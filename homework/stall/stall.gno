// Lesson 2: Open your stall.
// Deploy this realm at gno.land/r/<your address>/stall/v0.
// When the chain activates it, init hands in your homework.
package stall

import apprentice "gno.land/r/g1m7yapmpyz7qe6yvwpxjks4nfuhu7fx52s82787/apprentice/v0"

func init(cur realm) {
	apprentice.OpenStall(cross(cur))
}

func Render(_ string) string {
	return "# My stall is open\n\nGraded by [Apprentice](/r/g1m7yapmpyz7qe6yvwpxjks4nfuhu7fx52s82787/apprentice/v0).\n"
}
