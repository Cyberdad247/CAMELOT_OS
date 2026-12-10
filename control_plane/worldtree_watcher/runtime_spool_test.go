package main

import (
    "os"
    "path/filepath"
    "testing"
)

func TestBoundedDeltaPreservesFullSegments(t *testing.T) {
    path := filepath.Join(t.TempDir(), "graph_deltas.go.jsonl")
    for i := 0; i < 2; i++ {
        if err := appendBoundedDelta(path, []byte("{}\n"), 3, 2); err != nil { t.Fatal(err) }
    }
    if err := appendBoundedDelta(path, []byte("{}\n"), 3, 2); err == nil { t.Fatal("expected capacity rejection") }
    for _, name := range []string{path, filepath.Join(filepath.Dir(path), "graph_deltas.go.1.jsonl")} {
        data, err := os.ReadFile(name)
        if err != nil || string(data) != "{}\n" { t.Fatalf("segment changed: %s %v", data, err) }
    }
}
