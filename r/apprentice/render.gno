package apprentice

import (
	"strings"

	"gno.land/p/nt/svg/v0"
	"gno.land/p/nt/ufmt/v0"

	rk "gno.land/p/g1m7yapmpyz7qe6yvwpxjks4nfuhu7fx52s82787/renderkit/v0"
)

const (
	pkgPath = "gno.land/r/g1m7yapmpyz7qe6yvwpxjks4nfuhu7fx52s82787/apprentice/v0"
	self    = "/r/g1m7yapmpyz7qe6yvwpxjks4nfuhu7fx52s82787/apprentice/v0"
)

type lessonInfo struct {
	title, icon, skill, summary string
}

var lessons = [lessonCount]lessonInfo{
	{"Sign the guestbook", "edit", "your first transaction", "Call a realm from your wallet."},
	{"Open your stall", "home", "your first realm", "Deploy a realm that hands in homework from its init."},
	{"Pour the right measure", "coins", "your first graded function", "Write a function. The chain runs it on test cases."},
	{"Read the recipe", "book", "reading code on chain", "Find an answer hidden in this realm's source."},
}

// Render draws the course.
func Render(path string) string {
	path = strings.Trim(path, "/")
	switch {
	case path == "":
		return renderHome()
	case strings.HasPrefix(path, "lesson/"):
		return renderLesson(strings.TrimPrefix(path, "lesson/"))
	case strings.HasPrefix(path, "u/"):
		return renderLearner(strings.TrimPrefix(path, "u/"))
	case path == "class":
		return renderClass()
	}
	return "# Not found\n\n[Back to the tavern](" + self + ")\n"
}

func renderHome() string {
	var b strings.Builder
	b.WriteString(rk.H(1, "trophy", "Apprentice"))
	b.WriteString("**Learn Gno by doing it. The chain grades your homework.**\n\n")
	b.WriteString("Four lessons, from your first transaction to your first graded function. " +
		"Homework is real code you deploy under your own address, and this realm checks it on chain. " +
		"Pass them all to become a Master of the tavern.\n\n")

	learnerCount, graduateCount, gradedCount := Stats()
	b.WriteString(rk.Columns(
		rk.Card(rk.H(3, "users", ufmt.Sprintf("%d", learnerCount))+"learners"),
		rk.Card(rk.H(3, "clipboard-check", ufmt.Sprintf("%d", gradedCount))+"hand-ins graded"),
		rk.Card(rk.H(3, "trophy", ufmt.Sprintf("%d", graduateCount))+"Masters"),
	))

	b.WriteString(rk.H(2, "list-numbered", "The lessons"))
	cards := []string{}
	for i, ls := range lessons {
		n := i + 1
		cards = append(cards, rk.Card(
			rk.H(3, ls.icon, ufmt.Sprintf("%d. %s", n, ls.title))+
				"*"+ls.skill+"*\n\n"+ls.summary+"\n\n"+
				rk.Button(ufmt.Sprintf("%s:lesson/%d", self, n), "Open lesson", "outline")))
	}
	b.WriteString(rk.Columns(cards[0], cards[1]))
	b.WriteString(rk.Columns(cards[2], cards[3]))

	b.WriteString(rk.Button(self+":lesson/1", "Start with lesson 1", "tip") + " ")
	b.WriteString(rk.Button(self+":class", "See the class", "outline") + "\n\n")
	b.WriteString(rk.Alert("TIP", "Your transcript",
		"Open `"+self+":u/<your address>` to see your progress, badge and the grader's feedback."))
	return b.String()
}

func renderLesson(n string) string {
	switch n {
	case "1":
		return lessonPage(1, lesson1())
	case "2":
		return lessonPage(2, lesson2())
	case "3":
		return lessonPage(3, lesson3())
	case "4":
		return lessonPage(4, lesson4())
	}
	return "# No such lesson\n\n[Back to the tavern](" + self + ")\n"
}

func lessonPage(n int, body string) string {
	ls := lessons[n-1]
	var b strings.Builder
	b.WriteString("[Apprentice](" + self + ") / Lesson " + ufmt.Sprintf("%d", n) + "\n\n")
	b.WriteString(rk.H(1, ls.icon, ufmt.Sprintf("Lesson %d: %s", n, ls.title)))
	b.WriteString("*You will learn: " + ls.skill + ".*\n\n")
	b.WriteString(body)
	if n < lessonCount {
		b.WriteString("\n" + rk.Button(ufmt.Sprintf("%s:lesson/%d", self, n+1), "Next lesson", "outline") + "\n")
	} else {
		b.WriteString("\n" + rk.Button(self+":class", "See the class", "outline") + "\n")
	}
	return b.String()
}

func lesson1() string {
	return "Every action on gno.land is a transaction: a message you sign with your wallet. " +
		"Your first one signs the tavern guestbook. It calls `Enroll`, a function of this realm.\n\n" +
		"Pick a nickname (2 to 20 letters, digits, `_` or `-`) and sign:\n\n" +
		"<gno-form exec=\"Enroll\">\n" +
		"  <gno-input name=\"nick\" type=\"text\" placeholder=\"your nickname\" />\n" +
		"</gno-form>\n\n" +
		rk.Details("Prefer the command line?", rk.Code("sh",
			"gnokey maketx call -pkgpath "+pkgPath+" -func Enroll -args \"yournick\" \\\n"+
				"  -gas-fee 1000000ugnot -gas-wanted 5000000 -broadcast -chainid gnoland-1 \\\n"+
				"  -remote https://rpc.gno.land:443 YOURKEY")) +
		rk.Alert("NOTE", "What just happened", "Your wallet signed a message calling `Enroll(\"yournick\")`. "+
			"The realm read who sent it from `cur.Previous()`, and wrote you into its state. Nobody can sign it for you.")
}

func lesson2() string {
	return "A realm is a Gno package with state, living at a path. You can deploy realms under " +
		"`gno.land/r/<your address>/`, and **only you can**. That is how this grader knows the homework is yours.\n\n" +
		"Your stall is a tiny realm. When the chain activates it, its `init` calls `OpenStall`:\n\n" +
		rk.Code("go", "package stall\n\nimport apprentice \""+pkgPath+"\"\n\nfunc init(cur realm) {\n\tapprentice.OpenStall(cross(cur))\n}") +
		"Save it as `stall.gno` with this `gnomod.toml`, then deploy it:\n\n" +
		rk.Code("toml", "module = \"gno.land/r/<your address>/stall/v0\"\ngno = \"0.9\"") +
		rk.Code("sh", "gnokey maketx addpkg -pkgpath gno.land/r/<your address>/stall/v0 -pkgdir . \\\n"+
			"  -gas-fee 1000000ugnot -gas-wanted 20000000 -max-deposit 5000000ugnot \\\n"+
			"  -broadcast -chainid gnoland-1 -remote https://rpc.gno.land:443 YOURKEY") +
		rk.Alert("INFO", "The examiner takes a moment",
			"New packages on gno.land are checked by the package approver before they go live. "+
				"Your `init` runs, and your homework is handed in, when it activates. Check your transcript after a while.") +
		rk.Alert("NOTE", "What you learned", "`cross(cur)` crosses into another realm. On the other side, "+
			"`cur.Previous().PkgPath()` is your stall's path, which proves who wrote it.")
}

func lesson3() string {
	return "The tavern splits every bill. Write the function that says what each guest pays: " +
		"the total divided by the number of guests, **rounded up**, so the tavern is never short.\n\n" +
		rk.Code("go", "package measure\n\nimport apprentice \""+pkgPath+"\"\n\n"+
			"// split returns what each guest owes, rounded up.\n"+
			"func split(total, guests int) int {\n\treturn 0 // your code here\n}\n\n"+
			"func init(cur realm) {\n\tapprentice.Pour(cross(cur), split)\n}") +
		"Deploy it at `gno.land/r/<your address>/measure/v0` like your stall. " +
		"The grader runs **your** function on a dozen bills, some chosen at random when it activates, " +
		"so memorised answers fail.\n\n" +
		rk.Alert("TIP", "Failed?", "Your transcript shows the bill your function got wrong. "+
			"Paths are permanent on gno.land, so fix the code and deploy it as `measure/v1`.") +
		rk.Alert("NOTE", "What you learned", "Realms can hand each other functions. The grader called `split`, "+
			"but it ran as code from your realm: it cannot touch the grader's state, and the grader cannot touch yours.")
}

func lesson4() string {
	return "All Gno code is published on chain, in plain source. Anyone can read it before trusting it.\n\n" +
		"The barkeep keeps a recipe for every ticket number. Your ticket is on your transcript, and the recipe is in " +
		"[recipe.gno](" + self + "$source&file=recipe.gno). Work out `Recipe(your ticket)`, " +
		"by reading the code or with a free read-only query:\n\n" +
		rk.Code("sh", "gnokey query vm/qeval -remote https://rpc.gno.land:443 \\\n"+
			"  -data '"+pkgPath+".Recipe(1234)'") +
		"Then hand in the three ingredients, joined by `-`:\n\n" +
		"<gno-form exec=\"Taste\">\n" +
		"  <gno-input name=\"answer\" type=\"text\" placeholder=\"ingredient-ingredient-ingredient\" />\n" +
		"</gno-form>\n\n" +
		rk.Alert("NOTE", "What you learned", "Reading state is free and needs no wallet: `qeval` runs read-only code. "+
			"And because the source is on chain, you can always check what a realm will do with your coins.")
}

func renderLearner(addrStr string) string {
	addr := address(addrStr)
	if !addr.IsValid() {
		return "# Not an address\n\n[Back to the tavern](" + self + ")\n"
	}
	var b strings.Builder
	b.WriteString("[Apprentice](" + self + ") / Transcript\n\n")
	l := getLearner(addr)
	if l == nil {
		b.WriteString(rk.H(1, "user", "Not enrolled yet"))
		b.WriteString("`" + addrStr + "` has not visited the tavern.\n\n")
		b.WriteString(rk.Button(self+":lesson/1", "Start lesson 1", "tip") + "\n\n")
		b.WriteString(ufmt.Sprintf("Ticket for lesson 4: **%d**\n", Ticket(addr)))
		return b.String()
	}
	rank := l.rank()
	b.WriteString(rk.H(1, "user", rk.Text(l.Nick)))
	b.WriteString(badge(rank, l.passedCount()) + "\n\n")
	b.WriteString("**Rank:** " + orDash(rank) + " · **Progress:** " + rk.Progress(l.passedCount(), lessonCount) +
		ufmt.Sprintf(" · **Ticket:** %d · **Joined at block** %d\n\n", Ticket(addr), l.Joined))
	steps := []rk.Step{}
	for i, ls := range lessons {
		title := ufmt.Sprintf("Lesson %d: %s", i+1, ls.title)
		if h := l.Passed[i]; h != 0 {
			title += ufmt.Sprintf(" (block %d)", h)
		}
		steps = append(steps, rk.Step{Title: title, Href: ufmt.Sprintf("%s:lesson/%d", self, i+1), Done: l.Passed[i] != 0})
	}
	b.WriteString(rk.Steps(steps))
	if l.Stall != "" {
		b.WriteString("**Stall:** [" + l.Stall + "](" + strings.TrimPrefix(l.Stall, "gno.land") + ")\n\n")
	}
	if l.Measure != "" {
		b.WriteString("**Measure:** [" + l.Measure + "](" + strings.TrimPrefix(l.Measure, "gno.land") + "$source)\n\n")
	}
	if l.Feedback != "" {
		kind := "NOTE"
		if strings.Contains(l.Feedback, "not yet") {
			kind = "WARNING"
		}
		b.WriteString(rk.Alert(kind, "Grader feedback", l.Feedback))
	}
	return b.String()
}

func renderClass() string {
	var b strings.Builder
	b.WriteString("[Apprentice](" + self + ") / Class\n\n")
	b.WriteString(rk.H(1, "users", "The class"))
	if len(graduates) > 0 {
		b.WriteString(rk.H(2, "trophy", "Masters, in order of graduation"))
		for i, a := range graduates {
			l := getLearner(address(a))
			b.WriteString(ufmt.Sprintf("%d. [%s](%s:u/%s)\n", i+1, rk.Text(l.Nick), self, a))
		}
		b.WriteString("\n")
	}
	b.WriteString(rk.H(2, "list", "Everyone, in order of arrival"))
	if len(order) == 0 {
		b.WriteString("The tavern is empty. [Be the first.](" + self + ":lesson/1)\n")
		return b.String()
	}
	rows := [][]string{}
	start := 0
	if len(order) > 100 {
		start = len(order) - 100
	}
	for i := len(order) - 1; i >= start; i-- {
		l := getLearner(address(order[i]))
		rows = append(rows, []string{
			ufmt.Sprintf("%d", i+1),
			"[" + rk.Text(l.Nick) + "](" + self + ":u/" + order[i] + ")",
			orDash(l.rank()),
			rk.Progress(l.passedCount(), lessonCount),
		})
	}
	b.WriteString(rk.Table([]string{"#", "Learner", "Rank", "Progress"}, rows))
	return b.String()
}

// badge draws a learner's badge as an SVG image.
func badge(rank string, passed int) string {
	color := "#9ca3af"
	switch rank {
	case "Apprentice":
		color = "#b45309"
	case "Journeyman":
		color = "#6b7280"
	case "Master":
		color = "#ca8a04"
	}
	c := svg.NewCanvas(160, 160)
	c.Append(svg.NewCircle(80, 80, 76, color))
	c.Append(svg.NewCircle(80, 80, 62, "#1f2937"))
	t := svg.NewText(80, 78, orDash(rank), "#ffffff")
	t.Attr.Style = "font: bold 18px sans-serif; text-anchor: middle"
	c.Append(t)
	s := svg.NewText(80, 104, ufmt.Sprintf("%d / %d", passed, lessonCount), "#d1d5db")
	s.Attr.Style = "font: 14px sans-serif; text-anchor: middle"
	c.Append(s)
	return c.Render("badge: " + orDash(rank))
}

func orDash(s string) string {
	if s == "" {
		return "—"
	}
	return s
}
