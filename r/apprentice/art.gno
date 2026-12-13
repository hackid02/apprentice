package apprentice

import (
	"encoding/base64"
	"strings"

	"gno.land/p/nt/ufmt/v0"
)

// The realm draws its own pictures: every image on these pages is SVG
// generated here, on chain.

const (
	ink    = "#2b1d14" // dark wood
	wood   = "#8a5a35"
	wood2  = "#a8713f"
	brass  = "#d4a24a"
	cream  = "#f6ead2"
	ale    = "#e8a13a"
	foam   = "#fff8ea"
	green  = "#3f8f5a"
	muted  = "#b9a88f"
	family = "font-family='Georgia, serif'"
)

func img(alt, svg string) string {
	return "![" + alt + "](data:image/svg+xml;base64," + base64.StdEncoding.EncodeToString([]byte(svg)) + ")"
}

func svgOpen(w, h int) string {
	return ufmt.Sprintf("<svg xmlns='http://www.w3.org/2000/svg' width='%d' height='%d' viewBox='0 0 %d %d'>", w, h, w, h)
}

// heroSign is the tavern sign hanging over the course.
func heroSign() string {
	var b strings.Builder
	b.WriteString(svgOpen(720, 240))
	// bracket and chains
	b.WriteString("<rect x='40' y='14' width='640' height='10' rx='5' fill='" + ink + "'/>")
	b.WriteString("<path d='M180 24v34M540 24v34' stroke='" + muted + "' stroke-width='3' stroke-dasharray='6 4'/>")
	// board
	b.WriteString("<rect x='90' y='58' width='540' height='160' rx='18' fill='" + wood + "'/>")
	b.WriteString("<rect x='102' y='70' width='516' height='136' rx='12' fill='none' stroke='" + brass + "' stroke-width='3'/>")
	for i := 0; i < 4; i++ {
		y := 96 + i*30
		b.WriteString(ufmt.Sprintf("<path d='M112 %d h496' stroke='%s' stroke-width='2' opacity='.35'/>", y, wood2))
	}
	// mug
	b.WriteString("<g transform='translate(128 92)'>")
	b.WriteString("<rect x='0' y='16' width='58' height='72' rx='8' fill='" + ale + "'/>")
	b.WriteString("<path d='M58 32h12a12 12 0 0 1 0 40H58' fill='none' stroke='" + ale + "' stroke-width='8'/>")
	b.WriteString("<path d='M-4 18c6-16 22-18 32-10c8-10 26-8 34 6c-12 6-54 8-66 4z' fill='" + foam + "'/>")
	b.WriteString("</g>")
	// words
	b.WriteString("<text x='418' y='136' text-anchor='middle' " + family + " font-size='50' font-weight='bold' fill='" + cream + "' letter-spacing='2'>APPRENTICE</text>")
	b.WriteString("<text x='418' y='178' text-anchor='middle' " + family + " font-size='20' fill='" + brass + "'>the chain grades your homework</text>")
	b.WriteString("</svg>")
	return img("The Apprentice tavern sign", b.String())
}

// lessonArt is a small picture for each lesson.
func lessonArt(n int) string {
	var b strings.Builder
	b.WriteString(svgOpen(220, 120))
	b.WriteString("<rect width='220' height='120' rx='14' fill='" + cream + "'/>")
	switch n {
	case 1: // guestbook and quill
		b.WriteString("<path d='M40 30h68v66H40zM112 30h68v66h-68z' fill='#fff' stroke='" + wood + "' stroke-width='3'/>")
		b.WriteString("<path d='M52 48h44M52 60h44M52 72h30M124 48h44M124 60h20' stroke='" + muted + "' stroke-width='3'/>")
		b.WriteString("<path d='M150 84c20-30 36-52 52-64c-6 22-22 46-46 68z' fill='" + brass + "'/>")
		b.WriteString("<path d='M150 84l-6 10' stroke='" + ink + "' stroke-width='3'/>")
	case 2: // market stall
		b.WriteString("<path d='M46 50h128l-8-22H54z' fill='" + wood2 + "'/>")
		for i := 0; i < 4; i++ {
			c := ale
			if i%2 == 1 {
				c = cream
			}
			b.WriteString(ufmt.Sprintf("<path d='M%d 50a16 12 0 0 0 32 0z' fill='%s' stroke='%s' stroke-width='2'/>", 46+i*32, c, wood))
		}
		b.WriteString("<rect x='54' y='62' width='112' height='38' rx='4' fill='" + wood + "'/>")
		b.WriteString("<path d='M60 62v38M160 62v38' stroke='" + ink + "' stroke-width='4'/>")
		b.WriteString("<circle cx='92' cy='76' r='7' fill='" + green + "'/><circle cx='112' cy='76' r='7' fill='" + ale + "'/><circle cx='132' cy='76' r='7' fill='" + green + "'/>")
	case 3: // pouring into three mugs
		b.WriteString("<path d='M70 20h40l-6 22H76z' fill='" + wood + "'/>")
		b.WriteString("<path d='M100 42c4 14 8 22 10 32' stroke='" + ale + "' stroke-width='5' fill='none'/>")
		for i := 0; i < 3; i++ {
			x := 52 + i*44
			b.WriteString(ufmt.Sprintf("<rect x='%d' y='70' width='30' height='34' rx='5' fill='%s'/>", x, ale))
			b.WriteString(ufmt.Sprintf("<path d='M%d 72c4-8 22-8 30 0z' fill='%s'/>", x, foam))
		}
		b.WriteString("<text x='176' y='40' " + family + " font-size='22' fill='" + ink + "'>&#247;3</text>")
	case 4: // recipe scroll
		b.WriteString("<rect x='60' y='22' width='100' height='78' rx='6' fill='#fff' stroke='" + wood + "' stroke-width='3'/>")
		b.WriteString("<rect x='52' y='16' width='116' height='12' rx='6' fill='" + wood2 + "'/><rect x='52' y='94' width='116' height='12' rx='6' fill='" + wood2 + "'/>")
		b.WriteString("<text x='72' y='50' font-family='monospace' font-size='12' fill='" + green + "'>func Recipe(</text>")
		b.WriteString("<path d='M72 62h70M72 74h52' stroke='" + muted + "' stroke-width='3'/>")
		b.WriteString("<circle cx='160' cy='84' r='16' fill='none' stroke='" + ink + "' stroke-width='4'/><path d='M171 95l14 14' stroke='" + ink + "' stroke-width='5'/>")
	}
	b.WriteString("</svg>")
	return img(lessons[n-1].title, b.String())
}

// medal is a learner's rank medal with a ring showing progress.
func medal(rank string, passed int) string {
	color := muted
	switch rank {
	case "Apprentice":
		color = "#b87333"
	case "Journeyman":
		color = "#a9b4bf"
	case "Master":
		color = brass
	}
	label := rank
	if label == "" {
		label = "Visitor"
	}
	var b strings.Builder
	b.WriteString(svgOpen(200, 200))
	// ribbon
	b.WriteString("<path d='M70 120l-22 70l30-14l18 24l14-70zM130 120l22 70l-30-14l-18 24l-14-70z' fill='" + wood + "'/>")
	// progress ring: 4 arcs
	for i := 0; i < lessonCount; i++ {
		c := "#e5dccb"
		if i < passed {
			c = green
		}
		b.WriteString(ufmt.Sprintf("<path d='%s' fill='none' stroke='%s' stroke-width='10' stroke-linecap='round'/>", arc(100, 92, 78, i), c))
	}
	b.WriteString("<circle cx='100' cy='92' r='62' fill='" + color + "'/>")
	b.WriteString("<circle cx='100' cy='92' r='52' fill='none' stroke='" + cream + "' stroke-width='2' opacity='.7'/>")
	b.WriteString("<text x='100' y='90' text-anchor='middle' " + family + " font-size='17' font-weight='bold' fill='" + ink + "'>" + label + "</text>")
	b.WriteString(ufmt.Sprintf("<text x='100' y='114' text-anchor='middle' %s font-size='14' fill='%s'>%d of %d</text>", family, ink, passed, lessonCount))
	b.WriteString("</svg>")
	return img("Medal: "+label+", "+ufmt.Sprintf("%d of %d lessons", passed, lessonCount), b.String())
}

// arc returns the path of quarter i of a ring, with a small gap between quarters.
func arc(cx, cy, r, i int) string {
	// Unit points (x1000) at the quarter starts -84, 6, 96, 186 degrees and
	// ends -6, 84, 174, 264 degrees: 78-degree arcs, clockwise from the top.
	starts := [4][2]int{{105, -995}, {995, 105}, {-105, 995}, {-995, -105}}
	ends := [4][2]int{{995, -105}, {105, 995}, {-995, 105}, {-105, -995}}
	s, e := starts[i], ends[i]
	return ufmt.Sprintf("M%d %d A%d %d 0 0 1 %d %d",
		cx+s[0]*r/1000, cy+s[1]*r/1000, r, r, cx+e[0]*r/1000, cy+e[1]*r/1000)
}
