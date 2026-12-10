//! `camelot-supervisor` — Cloudroom-assimilated harness supervisor primitives.
//!
//! Pure Rust `std` implementation (zero external dependencies) designed for
//! Camelot-OS 4 GB node RAM ceilings:
//! - [`startup_queue::StartupQueue`]: Caps simultaneous harness cold-starts to
//!   `max(1, logical_cpus / 2)` to prevent `VirtualAlloc` OOM spikes.
//! - [`idle_sleep::IdleSleepPolicy`]: Enforces Cloudroom's idle sleep timeouts
//!   (`10m` multi-harness, `30m` solo, `30s` child subagents) and reboot
//!   relaunch eligibility (`has_queued_work || idle_secs < 1800`).
//! - [`watchdog::ChildWatchdog`]: Tracks child subagent silence and emits a
//!   non-destructive [`watchdog::WatchdogAlert`] at most once per silent
//!   episode once silence reaches `>= 600s`.
//! - [`protocol::HarnessProtocol`] & [`protocol::SessionStateMachine`]:
//!   Typed harness protocol registry (`ClaudeStreamJson`, `CodexRpc`, `PiRpc`,
//!   `Acp(OpenCode | OpenClaw | Kimi | Droid)`) and validated session lifecycle.

pub mod startup_queue {
    //! Shared startup concurrency limiter with RAII permits.

    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;

    #[derive(Debug)]
    struct QueueInner {
        max_concurrent: usize,
        active: AtomicUsize,
    }

    /// Concurrency limiter that caps simultaneous harness cold-starts to
    /// `max(1, logical_cpus / 2)` so bursts of child processes do not trigger
    /// `VirtualAlloc` OOM spikes.
    #[derive(Debug, Clone)]
    pub struct StartupQueue {
        inner: Arc<QueueInner>,
    }

    /// RAII guard representing one active cold-start slot in a [`StartupQueue`].
    ///
    /// Automatically releases its slot when dropped, or immediately via
    /// [`StartupPermit::release`] / [`StartupQueue::release`].
    #[derive(Debug)]
    pub struct StartupPermit {
        inner: Arc<QueueInner>,
        released: bool,
    }

    impl StartupQueue {
        /// Creates a queue sized from the host's detected logical CPU count:
        /// `max(1, logical_cpus / 2)`.
        #[must_use]
        pub fn new() -> Self {
            let logical_cpus = std::thread::available_parallelism()
                .map(|n| n.get())
                .unwrap_or(1);
            Self::for_logical_cpus(logical_cpus)
        }

        /// Creates a queue using the Cloudroom formula `max(1, logical_cpus / 2)`.
        #[must_use]
        pub fn for_logical_cpus(logical_cpus: usize) -> Self {
            Self::with_limit((logical_cpus / 2).max(1))
        }

        /// Creates a queue with an explicit concurrency cap (minimum `1`).
        #[must_use]
        pub fn with_limit(max_concurrent: usize) -> Self {
            Self {
                inner: Arc::new(QueueInner {
                    max_concurrent: max_concurrent.max(1),
                    active: AtomicUsize::new(0),
                }),
            }
        }

        /// Maximum simultaneous cold-starts permitted by this queue.
        #[must_use]
        pub fn max_concurrent(&self) -> usize {
            self.inner.max_concurrent
        }

        /// Current number of held startup slots.
        #[must_use]
        pub fn active_count(&self) -> usize {
            self.inner.active.load(Ordering::Acquire)
        }

        /// Remaining startup slots available right now.
        #[must_use]
        pub fn available_slots(&self) -> usize {
            self.inner
                .max_concurrent
                .saturating_sub(self.active_count())
        }

        /// Attempts to acquire a cold-start permit without blocking.
        ///
        /// Returns `Some(StartupPermit)` if a slot was available, or `None` if
        /// the queue is currently at capacity.
        #[must_use]
        pub fn try_acquire(&self) -> Option<StartupPermit> {
            let mut current = self.inner.active.load(Ordering::Acquire);
            loop {
                if current >= self.inner.max_concurrent {
                    return None;
                }
                match self.inner.active.compare_exchange_weak(
                    current,
                    current + 1,
                    Ordering::AcqRel,
                    Ordering::Acquire,
                ) {
                    Ok(_) => {
                        return Some(StartupPermit {
                            inner: Arc::clone(&self.inner),
                            released: false,
                        });
                    }
                    Err(observed) => current = observed,
                }
            }
        }

        /// Explicitly releases a previously acquired [`StartupPermit`].
        pub fn release(&self, permit: StartupPermit) {
            permit.release();
        }
    }

    impl Default for StartupQueue {
        fn default() -> Self {
            Self::new()
        }
    }

    impl StartupPermit {
        /// Explicitly releases this permit before it goes out of scope.
        pub fn release(mut self) {
            self.release_once();
        }

        fn release_once(&mut self) {
            if !self.released {
                self.released = true;
                self.inner.active.fetch_sub(1, Ordering::AcqRel);
            }
        }
    }

    impl Drop for StartupPermit {
        fn drop(&mut self) {
            self.release_once();
        }
    }
}

pub mod idle_sleep {
    //! Idle session sleep rules and reboot relaunch eligibility.

    use std::time::Duration;

    /// Idle timeout when multiple harnesses are active (`10m`).
    pub const MULTI_HARNESS_IDLE_SECS: u64 = 600;
    /// Idle timeout when a single harness is active (`30m`).
    pub const SOLO_HARNESS_IDLE_SECS: u64 = 1800;
    /// Idle timeout for child subagent harnesses (`30s`).
    pub const CHILD_SUBAGENT_IDLE_SECS: u64 = 30;
    /// Maximum idle duration (exclusive) for reboot relaunch without queued work (`30m`).
    pub const REBOOT_RELAUNCH_IDLE_WINDOW_SECS: u64 = 1800;

    /// Distinguishes top-level primary harnesses from child subagent harnesses.
    #[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
    pub enum SessionRole {
        Primary,
        ChildSubagent,
    }

    /// Cloudroom idle sleep & reboot relaunch policy.
    #[derive(Debug, Clone, Copy, PartialEq, Eq)]
    pub struct IdleSleepPolicy {
        pub multi_harness_timeout: Duration,
        pub solo_harness_timeout: Duration,
        pub child_subagent_timeout: Duration,
        pub reboot_relaunch_idle_window_secs: u64,
    }

    impl IdleSleepPolicy {
        /// Returns the canonical Cloudroom policy:
        /// - `10m` (`600s`) when multiple harnesses are active
        /// - `30m` (`1800s`) when solo
        /// - `30s` for child subagents
        /// - Reboot relaunch only if `has_queued_work || idle_secs < 1800`
        #[must_use]
        pub const fn cloudroom_default() -> Self {
            Self {
                multi_harness_timeout: Duration::from_secs(MULTI_HARNESS_IDLE_SECS),
                solo_harness_timeout: Duration::from_secs(SOLO_HARNESS_IDLE_SECS),
                child_subagent_timeout: Duration::from_secs(CHILD_SUBAGENT_IDLE_SECS),
                reboot_relaunch_idle_window_secs: REBOOT_RELAUNCH_IDLE_WINDOW_SECS,
            }
        }

        /// Computes the idle sleep timeout for a session given its role and the
        /// total number of currently active harnesses.
        #[must_use]
        pub const fn timeout_for(
            &self,
            role: SessionRole,
            active_harness_count: usize,
        ) -> Duration {
            match role {
                SessionRole::ChildSubagent => self.child_subagent_timeout,
                SessionRole::Primary => {
                    if active_harness_count > 1 {
                        self.multi_harness_timeout
                    } else {
                        self.solo_harness_timeout
                    }
                }
            }
        }

        /// Returns `true` if a session has been idle long enough to transition
        /// into [`crate::protocol::SessionState::Sleeping`].
        #[must_use]
        pub const fn should_sleep(
            &self,
            role: SessionRole,
            active_harness_count: usize,
            idle_secs: u64,
        ) -> bool {
            idle_secs >= self.timeout_for(role, active_harness_count).as_secs()
        }

        /// Returns `true` if a session is eligible to be relaunched after a
        /// supervisor/host reboot.
        ///
        /// Cloudroom rule: eligible iff `has_queued_work || idle_secs < 1800`.
        #[must_use]
        pub const fn should_relaunch_on_reboot(
            &self,
            has_queued_work: bool,
            idle_secs: u64,
        ) -> bool {
            has_queued_work || idle_secs < self.reboot_relaunch_idle_window_secs
        }
    }

    impl Default for IdleSleepPolicy {
        fn default() -> Self {
            Self::cloudroom_default()
        }
    }
}

pub mod watchdog {
    //! Non-destructive child subagent silence watchdog.

    use std::collections::BTreeMap;

    /// Default silence threshold before emitting an alert (`600s` / 10 minutes).
    pub const DEFAULT_SILENCE_THRESHOLD_SECS: u64 = 600;

    /// Non-destructive alert emitted when a child subagent has produced no
    /// observable activity for at least the configured threshold.
    #[derive(Debug, Clone, PartialEq, Eq)]
    pub struct WatchdogAlert {
        pub child_id: String,
        pub parent_id: String,
        pub silent_secs: u64,
    }

    #[derive(Debug, Clone)]
    struct ChildEntry {
        parent_id: String,
        last_activity_secs: u64,
        alerted_in_episode: bool,
    }

    /// Tracks child subagent last-activity timestamps and emits a
    /// non-destructive [`WatchdogAlert`] at most once per silent episode.
    #[derive(Debug, Clone)]
    pub struct ChildWatchdog {
        threshold_secs: u64,
        children: BTreeMap<String, ChildEntry>,
    }

    impl ChildWatchdog {
        /// Creates a watchdog with the canonical `600s` (10-minute) threshold.
        #[must_use]
        pub fn new() -> Self {
            Self::with_threshold_secs(DEFAULT_SILENCE_THRESHOLD_SECS)
        }

        /// Creates a watchdog with a custom silence threshold in seconds.
        #[must_use]
        pub fn with_threshold_secs(threshold_secs: u64) -> Self {
            Self {
                threshold_secs,
                children: BTreeMap::new(),
            }
        }

        /// Returns the configured silence threshold in seconds.
        #[must_use]
        pub const fn threshold_secs(&self) -> u64 {
            self.threshold_secs
        }

        /// Returns the number of currently tracked child subagents.
        #[must_use]
        pub fn tracked_count(&self) -> usize {
            self.children.len()
        }

        /// Registers (or re-registers) a child subagent with its parent and
        /// initial activity timestamp in monotonic seconds.
        pub fn register(
            &mut self,
            child_id: impl Into<String>,
            parent_id: impl Into<String>,
            now_secs: u64,
        ) {
            self.children.insert(
                child_id.into(),
                ChildEntry {
                    parent_id: parent_id.into(),
                    last_activity_secs: now_secs,
                    alerted_in_episode: false,
                },
            );
        }

        /// Records new activity for a tracked child, resetting any prior
        /// silent-episode alert latch so a future silent episode can alert again.
        ///
        /// Returns `true` if the child was tracked, `false` otherwise.
        pub fn record_activity(&mut self, child_id: &str, now_secs: u64) -> bool {
            if let Some(entry) = self.children.get_mut(child_id) {
                entry.last_activity_secs = now_secs;
                entry.alerted_in_episode = false;
                true
            } else {
                false
            }
        }

        /// Removes a child from watchdog tracking (e.g., after clean exit).
        pub fn unregister(&mut self, child_id: &str) -> bool {
            self.children.remove(child_id).is_some()
        }

        /// Evaluates all tracked children against `now_secs` and returns
        /// non-destructive [`WatchdogAlert`]s for every child whose silence
        /// reached `>= threshold_secs` and has not yet alerted in this episode.
        ///
        /// Tracked children are never removed or terminated by `poll`.
        pub fn poll(&mut self, now_secs: u64) -> Vec<WatchdogAlert> {
            let mut alerts = Vec::new();
            for (child_id, entry) in &mut self.children {
                let silent_secs = now_secs.saturating_sub(entry.last_activity_secs);
                if silent_secs >= self.threshold_secs && !entry.alerted_in_episode {
                    entry.alerted_in_episode = true;
                    alerts.push(WatchdogAlert {
                        child_id: child_id.clone(),
                        parent_id: entry.parent_id.clone(),
                        silent_secs,
                    });
                }
            }
            alerts
        }
    }

    impl Default for ChildWatchdog {
        fn default() -> Self {
            Self::new()
        }
    }
}

pub mod protocol {
    //! Harness protocol registry and session lifecycle state machine.

    use std::fmt;

    /// Supported Agent Client Protocol (ACP) harness targets.
    #[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
    pub enum AcpHarness {
        OpenCode,
        OpenClaw,
        Kimi,
        Droid,
    }

    impl AcpHarness {
        /// Canonical lowercase identifier for this ACP harness.
        #[must_use]
        pub const fn as_str(&self) -> &'static str {
            match self {
                Self::OpenCode => "opencode",
                Self::OpenClaw => "openclaw",
                Self::Kimi => "kimi",
                Self::Droid => "droid",
            }
        }
    }

    impl fmt::Display for AcpHarness {
        fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
            f.write_str(self.as_str())
        }
    }

    /// Wire protocol spoken by a supervised agent harness.
    #[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
    pub enum HarnessProtocol {
        ClaudeStreamJson,
        CodexRpc,
        PiRpc,
        Acp(AcpHarness),
    }

    impl HarnessProtocol {
        /// Canonical protocol identifier string.
        #[must_use]
        pub const fn as_str(&self) -> &'static str {
            match self {
                Self::ClaudeStreamJson => "claude-stream-json",
                Self::CodexRpc => "codex-rpc",
                Self::PiRpc => "pi-rpc",
                Self::Acp(AcpHarness::OpenCode) => "acp:opencode",
                Self::Acp(AcpHarness::OpenClaw) => "acp:openclaw",
                Self::Acp(AcpHarness::Kimi) => "acp:kimi",
                Self::Acp(AcpHarness::Droid) => "acp:droid",
            }
        }
    }

    impl fmt::Display for HarnessProtocol {
        fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
            f.write_str(self.as_str())
        }
    }

    /// Lifecycle states of a supervised harness session.
    #[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
    pub enum SessionState {
        Initializing,
        Active,
        Sleeping,
        Suspended,
        Closed,
        ProcessLost,
    }

    impl SessionState {
        /// Returns `true` if the transition `self -> next` is valid.
        #[must_use]
        pub const fn can_transition_to(self, next: Self) -> bool {
            use SessionState::*;
            matches!(
                (self, next),
                (Initializing, Active | Closed | ProcessLost)
                    | (Active, Sleeping | Suspended | Closed | ProcessLost)
                    | (Sleeping, Active | Suspended | Closed | ProcessLost)
                    | (Suspended, Initializing | Active | Closed | ProcessLost)
                    | (ProcessLost, Initializing | Closed)
            )
        }

        /// Returns `true` if no further transitions are permitted from this state.
        #[must_use]
        pub const fn is_terminal(self) -> bool {
            matches!(self, Self::Closed)
        }
    }

    /// Error returned when an invalid session state transition is attempted.
    #[derive(Debug, Clone, Copy, PartialEq, Eq)]
    pub struct TransitionError {
        pub from: SessionState,
        pub to: SessionState,
    }

    impl fmt::Display for TransitionError {
        fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
            write!(
                f,
                "invalid session state transition: {:?} -> {:?}",
                self.from, self.to
            )
        }
    }

    impl std::error::Error for TransitionError {}

    /// Supervised harness session state machine bound to a [`HarnessProtocol`].
    #[derive(Debug, Clone, PartialEq, Eq)]
    pub struct SessionStateMachine {
        session_id: String,
        protocol: HarnessProtocol,
        state: SessionState,
    }

    impl SessionStateMachine {
        /// Starts a new session in [`SessionState::Initializing`].
        #[must_use]
        pub fn new(session_id: impl Into<String>, protocol: HarnessProtocol) -> Self {
            Self {
                session_id: session_id.into(),
                protocol,
                state: SessionState::Initializing,
            }
        }

        #[must_use]
        pub fn session_id(&self) -> &str {
            &self.session_id
        }

        #[must_use]
        pub const fn protocol(&self) -> HarnessProtocol {
            self.protocol
        }

        #[must_use]
        pub const fn state(&self) -> SessionState {
            self.state
        }

        /// Attempts to transition the session to `next`, returning the previous
        /// state on success or a [`TransitionError`] on an illegal edge.
        pub fn transition_to(&mut self, next: SessionState) -> Result<SessionState, TransitionError> {
            if self.state.can_transition_to(next) {
                let prev = self.state;
                self.state = next;
                Ok(prev)
            } else {
                Err(TransitionError {
                    from: self.state,
                    to: next,
                })
            }
        }

        pub fn activate(&mut self) -> Result<SessionState, TransitionError> {
            self.transition_to(SessionState::Active)
        }

        pub fn sleep(&mut self) -> Result<SessionState, TransitionError> {
            self.transition_to(SessionState::Sleeping)
        }

        pub fn suspend(&mut self) -> Result<SessionState, TransitionError> {
            self.transition_to(SessionState::Suspended)
        }

        pub fn mark_process_lost(&mut self) -> Result<SessionState, TransitionError> {
            self.transition_to(SessionState::ProcessLost)
        }

        pub fn close(&mut self) -> Result<SessionState, TransitionError> {
            self.transition_to(SessionState::Closed)
        }

        pub fn relaunch(&mut self) -> Result<SessionState, TransitionError> {
            self.transition_to(SessionState::Initializing)
        }
    }
}

pub use idle_sleep::{
    IdleSleepPolicy, SessionRole, CHILD_SUBAGENT_IDLE_SECS, MULTI_HARNESS_IDLE_SECS,
    REBOOT_RELAUNCH_IDLE_WINDOW_SECS, SOLO_HARNESS_IDLE_SECS,
};
pub use protocol::{
    AcpHarness, HarnessProtocol, SessionState, SessionStateMachine, TransitionError,
};
pub use startup_queue::{StartupPermit, StartupQueue};
pub use watchdog::{ChildWatchdog, WatchdogAlert, DEFAULT_SILENCE_THRESHOLD_SECS};

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    // -------------------------------------------------------------------------
    // StartupQueue tests
    // -------------------------------------------------------------------------

    #[test]
    fn startup_queue_caps_to_half_logical_cpus_with_floor_of_one() {
        assert_eq!(StartupQueue::for_logical_cpus(0).max_concurrent(), 1);
        assert_eq!(StartupQueue::for_logical_cpus(1).max_concurrent(), 1);
        assert_eq!(StartupQueue::for_logical_cpus(2).max_concurrent(), 1);
        assert_eq!(StartupQueue::for_logical_cpus(3).max_concurrent(), 1);
        assert_eq!(StartupQueue::for_logical_cpus(4).max_concurrent(), 2);
        assert_eq!(StartupQueue::for_logical_cpus(16).max_concurrent(), 8);
    }

    #[test]
    fn startup_queue_enforces_limit_and_releases_via_raii_and_explicit_release() {
        let queue = StartupQueue::for_logical_cpus(4); // cap = 2
        assert_eq!(queue.max_concurrent(), 2);
        assert_eq!(queue.active_count(), 0);
        assert_eq!(queue.available_slots(), 2);

        let p1 = queue.try_acquire().expect("first slot should succeed");
        let p2 = queue.try_acquire().expect("second slot should succeed");
        assert_eq!(queue.active_count(), 2);
        assert_eq!(queue.available_slots(), 0);
        assert!(queue.try_acquire().is_none(), "third slot must be rejected");

        // Explicit release frees a slot immediately.
        queue.release(p1);
        assert_eq!(queue.active_count(), 1);
        assert_eq!(queue.available_slots(), 1);

        {
            let _p3 = queue.try_acquire().expect("re-acquired slot");
            assert_eq!(queue.active_count(), 2);
            assert!(queue.try_acquire().is_none());
        } // _p3 dropped here -> RAII release

        assert_eq!(queue.active_count(), 1);
        p2.release();
        assert_eq!(queue.active_count(), 0);
        assert_eq!(queue.available_slots(), 2);
    }

    #[test]
    fn startup_queue_is_thread_safe_across_clones() {
        let queue = StartupQueue::with_limit(2);
        let q_clone = queue.clone();
        let p1 = queue.try_acquire().unwrap();
        let p2 = q_clone.try_acquire().unwrap();

        let handle = std::thread::spawn(move || q_clone.try_acquire().is_none());
        assert!(handle.join().unwrap(), "queue must appear full from worker thread");

        drop(p1);
        drop(p2);
        assert_eq!(queue.active_count(), 0);
    }

    // -------------------------------------------------------------------------
    // IdleSleepPolicy tests
    // -------------------------------------------------------------------------

    #[test]
    fn idle_sleep_policy_timeouts_match_cloudroom_spec() {
        let policy = IdleSleepPolicy::default();

        // Multi-harness active -> 10m (600s)
        assert_eq!(
            policy.timeout_for(SessionRole::Primary, 2),
            Duration::from_secs(600)
        );
        assert!(!policy.should_sleep(SessionRole::Primary, 2, 599));
        assert!(policy.should_sleep(SessionRole::Primary, 2, 600));

        // Solo harness active -> 30m (1800s)
        assert_eq!(
            policy.timeout_for(SessionRole::Primary, 1),
            Duration::from_secs(1800)
        );
        assert!(!policy.should_sleep(SessionRole::Primary, 1, 1799));
        assert!(policy.should_sleep(SessionRole::Primary, 1, 1800));

        // Child subagent -> 30s regardless of active harness count
        assert_eq!(
            policy.timeout_for(SessionRole::ChildSubagent, 1),
            Duration::from_secs(30)
        );
        assert_eq!(
            policy.timeout_for(SessionRole::ChildSubagent, 5),
            Duration::from_secs(30)
        );
        assert!(!policy.should_sleep(SessionRole::ChildSubagent, 1, 29));
        assert!(policy.should_sleep(SessionRole::ChildSubagent, 1, 30));
    }

    #[test]
    fn idle_sleep_policy_reboot_relaunch_eligibility() {
        let policy = IdleSleepPolicy::default();

        // Queued work always relaunches, even if idle >= 1800s.
        assert!(policy.should_relaunch_on_reboot(true, 0));
        assert!(policy.should_relaunch_on_reboot(true, 1800));
        assert!(policy.should_relaunch_on_reboot(true, 86_400));

        // Without queued work, only relaunches if idle_secs < 1800.
        assert!(policy.should_relaunch_on_reboot(false, 0));
        assert!(policy.should_relaunch_on_reboot(false, 1799));
        assert!(!policy.should_relaunch_on_reboot(false, 1800));
        assert!(!policy.should_relaunch_on_reboot(false, 3600));
    }

    // -------------------------------------------------------------------------
    // ChildWatchdog tests
    // -------------------------------------------------------------------------

    #[test]
    fn child_watchdog_fires_once_per_silent_episode_and_is_non_destructive() {
        let mut wd = ChildWatchdog::new();
        assert_eq!(wd.threshold_secs(), 600);

        wd.register("child-1", "parent-a", 1_000);
        wd.register("child-2", "parent-a", 1_100);
        assert_eq!(wd.tracked_count(), 2);

        // At t=1599, child-1 silent for 599s -> no alert.
        assert!(wd.poll(1_599).is_empty());

        // At t=1600, child-1 silent for 600s -> fires exactly once.
        let alerts = wd.poll(1_600);
        assert_eq!(
            alerts,
            vec![WatchdogAlert {
                child_id: "child-1".to_string(),
                parent_id: "parent-a".to_string(),
                silent_secs: 600,
            }]
        );

        // Non-destructive: child-1 remains tracked.
        assert_eq!(wd.tracked_count(), 2);

        // Polling again at t=1650 must NOT re-fire for child-1; child-2 is only at 550s.
        assert!(wd.poll(1_650).is_empty());

        // Activity on child-1 resets its silent episode.
        assert!(wd.record_activity("child-1", 1_650));

        // At t=1700, child-2 hits 600s silence; child-1 is only at 50s.
        let alerts = wd.poll(1_700);
        assert_eq!(
            alerts,
            vec![WatchdogAlert {
                child_id: "child-2".to_string(),
                parent_id: "parent-a".to_string(),
                silent_secs: 600,
            }]
        );

        // At t=2250, child-1 enters a NEW silent episode (>= 600s since 1650) -> alerts again.
        let alerts = wd.poll(2_250);
        assert_eq!(
            alerts,
            vec![WatchdogAlert {
                child_id: "child-1".to_string(),
                parent_id: "parent-a".to_string(),
                silent_secs: 600,
            }]
        );

        assert!(wd.unregister("child-1"));
        assert_eq!(wd.tracked_count(), 1);
    }

    // -------------------------------------------------------------------------
    // HarnessProtocol & SessionStateMachine tests
    // -------------------------------------------------------------------------

    #[test]
    fn harness_protocol_covers_all_required_variants() {
        let protocols = [
            (HarnessProtocol::ClaudeStreamJson, "claude-stream-json"),
            (HarnessProtocol::CodexRpc, "codex-rpc"),
            (HarnessProtocol::PiRpc, "pi-rpc"),
            (HarnessProtocol::Acp(AcpHarness::OpenCode), "acp:opencode"),
            (HarnessProtocol::Acp(AcpHarness::OpenClaw), "acp:openclaw"),
            (HarnessProtocol::Acp(AcpHarness::Kimi), "acp:kimi"),
            (HarnessProtocol::Acp(AcpHarness::Droid), "acp:droid"),
        ];

        for (proto, expected) in protocols {
            assert_eq!(proto.as_str(), expected);
            assert_eq!(proto.to_string(), expected);
        }
    }

    #[test]
    fn session_state_machine_enforces_lifecycle_transitions() {
        let mut sm = SessionStateMachine::new("sess-01", HarnessProtocol::CodexRpc);
        assert_eq!(sm.state(), SessionState::Initializing);
        assert_eq!(sm.protocol(), HarnessProtocol::CodexRpc);

        // Cannot sleep directly from Initializing.
        assert_eq!(
            sm.sleep(),
            Err(TransitionError {
                from: SessionState::Initializing,
                to: SessionState::Sleeping,
            })
        );

        // Normal lifecycle: Initializing -> Active -> Sleeping -> Active -> Suspended -> Initializing -> Active
        assert_eq!(sm.activate(), Ok(SessionState::Initializing));
        assert_eq!(sm.sleep(), Ok(SessionState::Active));
        assert_eq!(sm.activate(), Ok(SessionState::Sleeping));
        assert_eq!(sm.suspend(), Ok(SessionState::Active));
        assert_eq!(sm.relaunch(), Ok(SessionState::Suspended));
        assert_eq!(sm.activate(), Ok(SessionState::Initializing));

        // Crash recovery: Active -> ProcessLost -> Initializing -> Closed
        assert_eq!(sm.mark_process_lost(), Ok(SessionState::Active));
        assert_eq!(
            sm.sleep(),
            Err(TransitionError {
                from: SessionState::ProcessLost,
                to: SessionState::Sleeping,
            })
        );
        assert_eq!(sm.relaunch(), Ok(SessionState::ProcessLost));
        assert_eq!(sm.close(), Ok(SessionState::Initializing));
        assert!(sm.state().is_terminal());

        // Closed is terminal: no further transitions allowed.
        assert_eq!(
            sm.activate(),
            Err(TransitionError {
                from: SessionState::Closed,
                to: SessionState::Active,
            })
        );
        assert_eq!(
            sm.relaunch(),
            Err(TransitionError {
                from: SessionState::Closed,
                to: SessionState::Initializing,
            })
        );
    }
}
