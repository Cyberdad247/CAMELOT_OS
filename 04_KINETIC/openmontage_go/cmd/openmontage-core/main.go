package main

import (
	"fmt"
	"os"
	"strings"

	openmontage "camelot_os/openmontage_go"
)

func usage() {
	fmt.Fprintln(os.Stderr, "openmontage-core (Go OpenMontage governance core)")
	fmt.Fprintln(os.Stderr, "Usage:")
	fmt.Fprintln(os.Stderr, "  validate-pipeline <defs_dir> <name>")
	fmt.Fprintln(os.Stderr, "  stage-order <defs_dir> <name>")
	fmt.Fprintln(os.Stderr, "  next-stage <base_dir> <project_id> <pipeline_type> <defs_dir>")
	os.Exit(2)
}

func main() {
	args := os.Args[1:]
	if len(args) == 0 {
		usage()
	}
	switch args[0] {
	case "validate-pipeline":
		if len(args) != 3 {
			usage()
		}
		m, err := openmontage.LoadPipeline(args[1], args[2])
		if err != nil {
			fmt.Fprintln(os.Stderr, "error:", err)
			os.Exit(1)
		}
		fmt.Printf("ok: %s v%s (%d stages)\n", m.Name, m.Version, len(m.Stages))
	case "stage-order":
		if len(args) != 3 {
			usage()
		}
		m, err := openmontage.LoadPipeline(args[1], args[2])
		if err != nil {
			fmt.Fprintln(os.Stderr, "error:", err)
			os.Exit(1)
		}
		fmt.Println(strings.Join(openmontage.GetStageOrder(m), ","))
	case "next-stage":
		if len(args) != 5 {
			usage()
		}
		next, ok, err := openmontage.GetNextStage(args[1], args[2], args[3], args[4])
		if err != nil {
			fmt.Fprintln(os.Stderr, "error:", err)
			os.Exit(1)
		}
		if !ok {
			fmt.Println("none")
		} else {
			fmt.Println(next)
		}
	default:
		usage()
	}
}
