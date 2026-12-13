# Renders the tool logos (Simple Icons SVGs, CC0 icon data; the marks remain
# their owners' trademarks) into reference images for the scene-2 film:
#   assets_src/tool_logos/png/<slug>.png    logo alone, brand colour, transparent
#   assets_src/tool_logos/tiles/<slug>.png  cube face: dark glass, logo + name
#   assets_src/tool_logos/sheet.jpg         every tile, grouped, for a prompt
#
# Needs: resvg-py, pillow, numpy.

import io
import os
import re

import numpy as np
import resvg_py
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), "..")
BASE = os.path.join(ROOT, "assets_src", "tool_logos")
SVG = os.path.join(BASE, "svg")

# group -> [(slug, label, brand hex)]; a black brand mark is drawn white
GROUPS = [
    ("AI models", [
        ("claude", "Claude", "D97757"),
        ("openai", "ChatGPT", "FFFFFF"),
        ("googlegemini", "Gemini", "8E75B2"),
        ("huggingface", "Hugging Face", "FFD21E"),
        ("gradio", "Gradio", "F97316"),
    ]),
    ("Agentic AI", [
        ("modelcontextprotocol", "MCP", "FFFFFF"),
        ("langchain", "LangChain", "7FC8FF"),
        ("langgraph", "LangGraph", "7FC8FF"),
        ("crewai", "CrewAI", "FF5A50"),
        ("cursor", "Cursor", "FFFFFF"),
    ]),
    ("Automation & workflows", [
        ("n8n", "n8n", "FF91AC"),
        ("make", "Make", "B266FF"),
        ("zapier", "Zapier", "FF4F00"),
    ]),
    ("Build & ship", [
        ("python", "Python", "3776AB"),
        ("react", "React", "61DAFB"),
        ("threedotjs", "Three.js", "FFFFFF"),
        ("nodedotjs", "Node.js", "5FA04E"),
        ("supabase", "Supabase", "3FCF8E"),
        ("mongodb", "MongoDB", "47A248"),
        ("postgresql", "PostgreSQL", "4169E1"),
        ("vercel", "Vercel", "FFFFFF"),
        ("amazonwebservices", "AWS", "FF9900"),
    ]),
]

FONT = "/System/Library/Fonts/Helvetica.ttc"


def logo(slug, hexcol, size):
    svg = open(os.path.join(SVG, slug + ".svg"), encoding="utf-8").read()
    svg = re.sub(r"<svg ", '<svg fill="#%s" ' % hexcol, svg, count=1)
    png = resvg_py.svg_to_bytes(svg_string=svg, width=size, height=size)
    return Image.open(io.BytesIO(bytes(png))).convert("RGBA")


def tile(slug, label, hexcol, S=512):
    t = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    # dark glass face with a thin warm rim, like the film's cubes
    face = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(face)
    r = int(S * 0.12)
    d.rounded_rectangle((8, 8, S - 8, S - 8), r, fill=(18, 18, 20, 255),
                        outline=(70, 40, 34, 255), width=3)
    g = np.zeros((S, S), np.float32)                  # soft top sheen
    g[:] = np.linspace(0.10, 0.0, S)[:, None]
    sheen = Image.fromarray((g * 255).astype(np.uint8))
    face.paste((255, 255, 255, 255), (0, 0), Image.composite(
        sheen, Image.new("L", (S, S), 0), face.split()[3]))
    t.alpha_composite(face)
    L = int(S * 0.42)
    lg = logo(slug, hexcol, L)
    glow = lg.filter(ImageFilter.GaussianBlur(S * 0.03))
    glow.putalpha(glow.split()[3].point(lambda v: int(v * 0.45)))
    pos = ((S - L) // 2, int(S * 0.17))
    t.alpha_composite(glow, pos)
    t.alpha_composite(lg, pos)
    f = ImageFont.truetype(FONT, int(S * 0.085))
    d = ImageDraw.Draw(t)
    w = d.textlength(label, font=f)
    d.text(((S - w) / 2, S * 0.71), label, font=f, fill=(236, 236, 236, 255))
    return t


os.makedirs(os.path.join(BASE, "png"), exist_ok=True)
os.makedirs(os.path.join(BASE, "tiles"), exist_ok=True)
rows = []
for gname, tools in GROUPS:
    tiles = []
    for slug, label, hexcol in tools:
        logo(slug, hexcol, 512).save(os.path.join(BASE, "png", slug + ".png"))
        tl = tile(slug, label, hexcol)
        tl.save(os.path.join(BASE, "tiles", slug + ".png"))
        tiles.append(tl.resize((220, 220), Image.LANCZOS))
    rows.append((gname, tiles))

# contact sheet
cols = max(len(t) for _, t in rows)
W = 40 + cols * 236
H = sum(60 + 236 for _ in rows) + 20
sheet = Image.new("RGB", (W, H), (8, 8, 9))
d = ImageDraw.Draw(sheet)
fh = ImageFont.truetype(FONT, 26)
y = 20
for gname, tiles in rows:
    d.text((30, y + 14), gname.upper(), font=fh, fill=(230, 90, 70))
    y += 56
    for i, tl in enumerate(tiles):
        sheet.paste(tl, (30 + i * 236, y), tl)
    y += 240
sheet.save(os.path.join(BASE, "sheet.jpg"), quality=90)
print("wrote", sum(len(t) for _, t in rows), "logos ->", BASE)
