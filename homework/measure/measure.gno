// Lesson 3: Pour the right measure.
// Deploy this realm at gno.land/r/<your address>/measure/v0.
// The grader runs split on a dozen bills. If it fails, fix it and
// deploy again as measure/v1.
package measure

import apprentice "gno.land/r/g1m7yapmpyz7qe6yvwpxjks4nfuhu7fx52s82787/apprentice/v0"

// split returns what each guest owes, rounded up.
func split(total, guests int) int {
	return 0 // your code here
}

func init(cur realm) {
	apprentice.Pour(cross(cur), split)
}

func Render(_ string) string {
	return "# My measure\n\nGraded by [Apprentice](/r/g1m7yapmpyz7qe6yvwpxjks4nfuhu7fx52s82787/apprentice/v0).\n"
}
