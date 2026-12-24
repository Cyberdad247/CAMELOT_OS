package main

import "testing"

func TestVpsctlExecuteCommands(t *testing.T) {
	if code := Execute([]string{"describe", "--json"}); code != 0 {
		t.Fatalf("describe --json returned %d", code)
	}
	if code := Execute([]string{"capabilities", "--json"}); code != 0 {
		t.Fatalf("capabilities --json returned %d", code)
	}
	if code := Execute([]string{"hermes", "dispatch", "--intent", "audit_mesh", "--target", "vps_hub", "--dry-run", "--json"}); code != 0 {
		t.Fatalf("hermes dispatch --dry-run returned %d", code)
	}
	if code := Execute([]string{"hermes", "dispatch", "--intent", "bad;rm", "--target", "vps_hub", "--dry-run"}); code != 2 {
		t.Fatalf("expected exit 2 for unsafe intent, got %d", code)
	}
	if code := Execute([]string{"cliproxy", "compact", "--prompt", "   summarize   vps   hub   status  ", "--dry-run", "--json"}); code != 0 {
		t.Fatalf("cliproxy compact --dry-run returned %d", code)
	}
	if code := Execute([]string{"cloudroom", "list", "--json"}); code != 0 {
		t.Fatalf("cloudroom list --json returned %d", code)
	}
	if code := Execute([]string{"cloudroom", "inspect", "--knight", "merlin_omega", "--json"}); code != 0 {
		t.Fatalf("cloudroom inspect --knight merlin_omega returned %d", code)
	}
	if code := Execute([]string{"youtube", "describe", "--json"}); code != 0 {
		t.Fatalf("youtube describe --json returned %d", code)
	}
	if code := Execute([]string{"youtube", "funnel", "--platform", "yt", "--json"}); code != 0 {
		t.Fatalf("youtube funnel --platform yt --json returned %d", code)
	}
}
