"""graphify_matroid.py - oriented-matroid sparsification for graphify.

Takes naive (head, relation, tail) triplets and returns a deterministic
minimal spanning subset: greedy matroid basis construction over GF(2).

Each token is mapped to a 16-bit vector by a deterministic hash (no
linear-algebra dependency, so this stays inside the 4 GB node ceiling).
A triplet contributes its three token vectors; triplets are walked in
input order and kept only if they increase the rank of the basis spanned
so far. Exact duplicates therefore collapse, and the result spans the
same token-vector space as the full naive set. Cost is O(n * rank) with
rank <= 16 - bounded sub-quadratic, unlike pairwise span search.

Public API:
    sparsify_triplets(triplets) -> list[tuple[str, str, str]]
    matroid_sparsify(text)      -> list[tuple[str, str, str]]
        (extracts naive triplets via graphify.extract_triplets, then sparsifies)
"""

from __future__ import annotations

from typing import Iterable, List, Sequence, Tuple

TripletTuple = Tuple[str, str, str]

BITS = 16


def _token_vector(token: str) -> int:
    """Deterministic 16-bit hash of a token (never the zero vector)."""
    h = 0
    for byte in token.encode("utf-8"):
        h = ((h << 5) - h + byte) & 0xFFFF
    return h or 1


class Hyperedge:
    """A directed-hypergraph edge: (head, relation, tail)."""

    __slots__ = ("head", "relation", "tail", "vec_head", "vec_relation", "vec_tail")

    def __init__(self, head: str, relation: str, tail: str):
        self.head = head
        self.relation = relation
        self.tail = tail
        self.vec_head = _token_vector(head)
        self.vec_relation = _token_vector(relation)
        self.vec_tail = _token_vector(tail)

    def vectors(self) -> Tuple[int, int, int]:
        return (self.vec_head, self.vec_relation, self.vec_tail)

    def as_tuple(self) -> TripletTuple:
        return (self.head, self.relation, self.tail)

    def __repr__(self) -> str:
        return "Hyperedge(head=%r, rel=%r, tail=%r)" % (self.head, self.relation, self.tail)


def _try_add(basis: List[int], vec: int) -> bool:
    """Insert vec into a GF(2) basis keyed by highest set bit.

    basis[p] holds a vector whose highest set bit is p (or 0 if none).
    Returns True iff vec was linearly independent of the current basis.
    """
    v = vec
    while v:
        pivot = v.bit_length() - 1
        if basis[pivot]:
            v ^= basis[pivot]
        else:
            basis[pivot] = v
            return True
    return False


def _rank(triplets: Sequence[TripletTuple]) -> int:
    basis = [0] * BITS
    rank = 0
    for head, relation, tail in triplets:
        for tok in (head, relation, tail):
            if _try_add(basis, _token_vector(tok)):
                rank += 1
    return rank


def sparsify_triplets(triplets: Iterable[TripletTuple]) -> List[TripletTuple]:
    """Greedy matroid-basis sparsification, preserving input order.

    A triplet is kept iff it increases the GF(2) rank of the token vectors
    spanned by the triplets kept so far. Exact duplicates and triplets
    whose tokens are already spanned by earlier triplets are dropped.
    """
    basis = [0] * BITS
    kept: List[TripletTuple] = []
    seen: set = set()
    for trip in triplets:
        if trip in seen:
            continue
        seen.add(trip)
        # Trial-insert the three token vectors against a copy of the basis
        # conceptually: insert for real, but only keep the triplet if it
        # contributed new rank. Basis growth from a dropped triplet is
        # impossible here because we only insert when checking this triplet
        # and any growth means it is kept - except a partially contributing
        # triplet still counts as kept, which is the desired semantics.
        before = sum(1 for b in basis if b)
        for tok in trip:
            _try_add(basis, _token_vector(tok))
        after = sum(1 for b in basis if b)
        if after > before:
            kept.append(trip)
    return kept


def matroid_sparsify(text: str) -> List[TripletTuple]:
    """Extract naive triplets from text and return the sparsified subset."""
    # Lazy import: canonical graphify imports this module at top level;
    # importing it back at module scope would be circular.
    try:
        from control_plane.graphify import extract_triplets
    except ImportError:  # loose-module loading (tests)
        from graphify import extract_triplets  # type: ignore[no-redef]

    naive = [(t.head, t.relation, t.tail) for t in extract_triplets(text)]
    return sparsify_triplets(naive)


if __name__ == "__main__":
    import sys

    if len(sys.argv) < 2:
        print("Usage: python -m control_plane.infra.graphify_matroid <file>", file=sys.stderr)
        raise SystemExit(1)
    text = open(sys.argv[1], encoding="utf-8").read()
    out = matroid_sparsify(text)
    print("Extracted %d sparsified triplets:" % len(out))
    for h, r, t in out:
        print("  (%r, %r, %r)" % (h, r, t))
