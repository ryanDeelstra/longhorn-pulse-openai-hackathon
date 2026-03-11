from __future__ import annotations

import math
from pathlib import Path

import imageio.v2 as imageio
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[1]
STILLS = ROOT / "artifacts" / "demo-video" / "stills"
OUTPUT = ROOT / "artifacts" / "demo-video" / "longhorn-pulse-demo.mp4"

WIDTH = 1920
HEIGHT = 1080
FPS = 24

FONT_DISPLAY = "/System/Library/Fonts/Avenir Next Condensed.ttc"
FONT_TEXT = "/System/Library/Fonts/Avenir Next.ttc"

ORANGE = (191, 87, 0)
LIGHT_ORANGE = (255, 181, 107)
TEXT = (248, 236, 223)
MUTED = (182, 166, 151)
SURFACE = (10, 10, 10)

SCENES = [
    {
        "duration": 12,
        "images": ["04-week-mon"],
        "title": "Longhorn Pulse",
        "eyebrow": "UT Austin Hackathon Demo",
        "body": "A route-first campus app that turns one schedule screenshot into a live map for every class transition.",
        "bullets": ["Phone-friendly onboarding", "Week and Live Now views", "Minimal 3D UT campus map"],
        "mode": "intro",
    },
    {
        "duration": 12,
        "images": ["01-importer-idle"],
        "title": "Start with one clear action",
        "eyebrow": "Onboarding",
        "body": "The app opens directly into a focused import shell instead of a dashboard. No setup forms, no extra tools, no fluff.",
        "bullets": ["UT EID entry point", "Camera-roll style screenshot flow"],
    },
    {
        "duration": 12,
        "images": ["02-importer-duo", "03-importer-ready", "04-week-mon"],
        "title": "Import in two taps",
        "eyebrow": "Button-only flow",
        "body": "Continue with UT EID, approve Duo, choose a MyUT screenshot, and land straight in the planner.",
        "bullets": ["Designed for screenshots and PDFs", "HEIC-friendly upload path"],
    },
    {
        "duration": 12,
        "images": ["04-week-mon"],
        "title": "Instant week overview",
        "eyebrow": "Week view",
        "body": "After import, Longhorn Pulse turns the schedule into a Monday through Friday routing plan with class counts and route context.",
        "bullets": ["Imported class count", "Day-by-day route planning"],
    },
    {
        "duration": 12,
        "images": ["04-week-mon", "05-week-tue"],
        "title": "Switch days and keep context",
        "eyebrow": "Planner controls",
        "body": "Day tabs make it easy to jump across the week while the planner keeps route legs and class density visible.",
        "bullets": ["Mon–Fri switching", "Per-day walking totals"],
    },
    {
        "duration": 12,
        "images": ["06-week-thu-selected"],
        "title": "Tap a class to focus the route",
        "eyebrow": "Interactive map",
        "body": "Selecting a class highlights the destination building, the orthogonal path across campus, and the timeline context on the right.",
        "bullets": ["Class cards", "Building focus", "Route-specific map state"],
    },
    {
        "duration": 12,
        "images": ["07-live-before"],
        "title": "Know the next move before the day starts",
        "eyebrow": "Live Now",
        "body": "Before the first class, the app surfaces the next destination and keeps the user anchored on the correct day automatically.",
        "bullets": ["Time-aware state", "Reference day logic"],
    },
    {
        "duration": 12,
        "images": ["08-live-walking"],
        "title": "Walk mode between classes",
        "eyebrow": "Live routing",
        "body": "Between classes, the live view shifts into a simple action: where to go next, how long the walk is, and which building to target.",
        "bullets": ["Next-building card", "Focused route line"],
    },
    {
        "duration": 12,
        "images": ["09-live-in-class", "10-live-done"],
        "title": "Adapt through the whole day",
        "eyebrow": "State machine",
        "body": "The same view handles in-class context, transition time, and the end-of-day handoff to tomorrow's first route.",
        "bullets": ["In class", "Walking", "Done for day"],
    },
    {
        "duration": 12,
        "images": ["10-live-done"],
        "title": "Built for one job only",
        "eyebrow": "Closing",
        "body": "Longhorn Pulse does not try to be an all-in-one student app. It is a clean route planner for getting between classes fast.",
        "bullets": ["Schedule screenshot in", "Campus route map out", "Ready for desktop demo and phone layout"],
        "mode": "outro",
    },
]

BASE_BACKGROUND: Image.Image | None = None


def main() -> None:
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    writer = imageio.get_writer(
        OUTPUT,
        fps=FPS,
        codec="libx264",
        quality=8,
        pixelformat="yuv420p",
    )

    scene_images = {
        key: Image.open(STILLS / f"{key}.png").convert("RGB")
        for scene in SCENES
        for key in scene["images"]
    }

    for scene in SCENES:
        frame_count = int(scene["duration"] * FPS)
        for frame_index in range(frame_count):
            progress = frame_index / max(1, frame_count - 1)
            frame = render_scene(scene, scene_images, progress)
            writer.append_data(np.asarray(frame))

    writer.close()
    print(f"Rendered {OUTPUT}")


def render_scene(scene: dict, image_cache: dict[str, Image.Image], progress: float) -> Image.Image:
    if scene.get("mode") == "intro":
        return render_intro(scene, image_cache, progress)
    if scene.get("mode") == "outro":
        return render_outro(scene, image_cache, progress)
    return render_standard(scene, image_cache, progress)


def render_intro(scene: dict, image_cache: dict[str, Image.Image], progress: float) -> Image.Image:
    background = build_background(progress)
    screenshot = render_full_bleed(image_cache[scene["images"][0]], 1.04 - 0.02 * ease(progress), dim=0.5, blur=4)
    background.alpha_composite(screenshot)
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    draw.rectangle((0, 0, WIDTH, HEIGHT), fill=(0, 0, 0, 92))
    draw_route_motif(draw, offset=progress)
    draw_text_block(
        draw,
        eyebrow=scene["eyebrow"],
        title=scene["title"],
        body=scene["body"],
        bullets=scene["bullets"],
        origin=(120, 140),
        width=740,
        title_size=116,
    )
    return Image.alpha_composite(background, overlay).convert("RGB")


def render_standard(scene: dict, image_cache: dict[str, Image.Image], progress: float) -> Image.Image:
    canvas = build_background(progress)
    draw = ImageDraw.Draw(canvas)
    draw_route_motif(draw, offset=progress)
    draw_text_block(
        draw,
        eyebrow=scene["eyebrow"],
        title=scene["title"],
        body=scene["body"],
        bullets=scene.get("bullets", []),
        origin=(110, 130),
        width=500,
        title_size=78,
    )

    screenshot = render_scene_image(scene, image_cache, progress)
    framed = place_card(screenshot, box=(620, 78, 1210, 924))
    canvas.alpha_composite(framed)
    draw_progress(draw, progress)
    return canvas.convert("RGB")


def render_outro(scene: dict, image_cache: dict[str, Image.Image], progress: float) -> Image.Image:
    canvas = build_background(progress)
    shot = render_scene_image(scene, image_cache, min(progress / 0.6, 1.0))
    framed = place_card(shot, box=(700, 96, 1100, 860), border=True)
    canvas.alpha_composite(framed)

    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    draw_route_motif(draw, offset=progress)
    fade = smoothstep(0.35, 1.0, progress)
    draw_text_block(
        draw,
        eyebrow=scene["eyebrow"],
        title=scene["title"],
        body=scene["body"],
        bullets=scene["bullets"],
        origin=(110, 140),
        width=540,
        title_size=84,
        alpha=int(255 * (0.82 + 0.18 * fade)),
    )

    brand_font = load_font(FONT_DISPLAY, 38)
    sub_font = load_font(FONT_TEXT, 20)
    footer_alpha = int(255 * fade)
    draw.text((110, 930), "LONGHORN PULSE", font=brand_font, fill=(*LIGHT_ORANGE, footer_alpha))
    draw.text((110, 980), "UT Austin route-first class planner", font=sub_font, fill=(*MUTED, footer_alpha))
    return Image.alpha_composite(canvas, overlay).convert("RGB")


def render_scene_image(scene: dict, image_cache: dict[str, Image.Image], progress: float) -> Image.Image:
    images = [image_cache[key] for key in scene["images"]]
    if len(images) == 1:
        zoom = 1.03 + 0.03 * ease(progress)
        return fit_image(images[0], (1210, 924), zoom=zoom)

    segment_length = 1 / (len(images) - 1)
    segment_index = min(len(images) - 2, int(progress / segment_length))
    local_t = (progress - segment_index * segment_length) / segment_length
    left_zoom = 1.02 + 0.025 * ease(progress)
    right_zoom = 1.04 + 0.02 * ease(progress)
    left = fit_image(images[segment_index], (1210, 924), zoom=left_zoom)
    right = fit_image(images[segment_index + 1], (1210, 924), zoom=right_zoom)
    return Image.blend(left, right, smoothstep(0.1, 0.9, local_t))


def build_background(progress: float) -> Image.Image:
    base = get_base_background().copy()
    grid = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(grid)
    offset = int(progress * 24)
    for x in range(-200, WIDTH + 200, 64):
        draw.line((x + offset, 0, x - 260 + offset, HEIGHT), fill=(255, 255, 255, 8), width=1)
    for y in range(0, HEIGHT, 72):
        draw.line((0, y, WIDTH, y), fill=(255, 255, 255, 6), width=1)

    return Image.alpha_composite(base, grid)


def get_base_background() -> Image.Image:
    global BASE_BACKGROUND
    if BASE_BACKGROUND is not None:
        return BASE_BACKGROUND

    xs = np.linspace(0, 1, WIDTH, dtype=np.float32)
    ys = np.linspace(0, 1, HEIGHT, dtype=np.float32)
    gx, gy = np.meshgrid(xs, ys)
    radial = np.clip(1.0 - np.sqrt((gx - 0.84) ** 2 + (gy - 0.06) ** 2) * 1.6, 0.0, 1.0)
    glow = 20 * radial + 8 * (1 - gy)
    red = np.clip(4 + glow + 14 * (1 - gx) * 0.15, 0, 255)
    green = np.clip(4 + glow * 0.45, 0, 255)
    blue = np.clip(4 + glow * 0.18, 0, 255)
    alpha = np.full_like(red, 255)
    array = np.stack([red, green, blue, alpha], axis=-1).astype(np.uint8)
    BASE_BACKGROUND = Image.fromarray(array, mode="RGBA")
    return BASE_BACKGROUND


def draw_route_motif(draw: ImageDraw.ImageDraw, offset: float) -> None:
    shift = int(50 * ease(offset))
    line_color = (*LIGHT_ORANGE, 180)
    glow_color = (255, 122, 69, 46)
    points = [(94, 860 - shift), (260, 860 - shift), (260, 718 - shift), (418, 718 - shift)]
    for width, alpha in ((18, 20), (10, 40), (5, 220)):
        tinted = glow_color if width > 10 else (*LIGHT_ORANGE, alpha)
        draw.line(points, fill=tinted, width=width, joint="curve")
    for cx, cy in (points[0], points[-1]):
        draw.ellipse((cx - 10, cy - 10, cx + 10, cy + 10), fill=line_color)


def draw_text_block(
    draw: ImageDraw.ImageDraw,
    *,
    eyebrow: str,
    title: str,
    body: str,
    bullets: list[str],
    origin: tuple[int, int],
    width: int,
    title_size: int,
    alpha: int = 255,
) -> None:
    x, y = origin
    eyebrow_font = load_font(FONT_TEXT, 24)
    title_font = load_font(FONT_DISPLAY, title_size)
    body_font = load_font(FONT_TEXT, 31)
    bullet_font = load_font(FONT_TEXT, 26)
    draw.text((x, y), eyebrow.upper(), font=eyebrow_font, fill=(*LIGHT_ORANGE, alpha))
    y += 48
    y = draw_wrapped_text(draw, title, title_font, x, y, width, fill=(*TEXT, alpha), line_gap=6)
    y += 24
    y = draw_wrapped_text(draw, body, body_font, x, y, width, fill=(*MUTED, alpha), line_gap=12)
    y += 28
    for bullet in bullets:
        draw.ellipse((x, y + 12, x + 10, y + 22), fill=(*LIGHT_ORANGE, alpha))
        y = draw_wrapped_text(draw, bullet, bullet_font, x + 26, y, width - 26, fill=(*TEXT, alpha), line_gap=10)
        y += 12


def draw_wrapped_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.FreeTypeFont,
    x: int,
    y: int,
    width: int,
    *,
    fill: tuple[int, int, int, int],
    line_gap: int,
) -> int:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = word if not current else f"{current} {word}"
        bbox = draw.textbbox((0, 0), candidate, font=font)
        if bbox[2] - bbox[0] <= width:
            current = candidate
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)

    for line in lines:
        draw.text((x, y), line, font=font, fill=fill)
        bbox = draw.textbbox((x, y), line, font=font)
        y = bbox[3] + line_gap
    return y


def place_card(image: Image.Image, *, box: tuple[int, int, int, int], border: bool = False) -> Image.Image:
    x, y, width, height = box
    layer = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    shadow = Image.new("RGBA", (width + 80, height + 80), (0, 0, 0, 0))
    shadow_draw = ImageDraw.Draw(shadow)
    shadow_draw.rounded_rectangle((30, 30, width + 30, height + 30), radius=44, fill=(0, 0, 0, 210))
    shadow = shadow.filter(ImageFilter.GaussianBlur(24))
    layer.alpha_composite(shadow, (x - 40, y - 28))

    card = Image.new("RGBA", (width, height), (15, 15, 15, 255))
    mask = Image.new("L", (width, height), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.rounded_rectangle((0, 0, width, height), radius=42, fill=255)
    card.paste(image.resize((width, height), Image.Resampling.LANCZOS), (0, 0))
    if border:
        border_draw = ImageDraw.Draw(card)
        border_draw.rounded_rectangle((1, 1, width - 2, height - 2), radius=42, outline=(255, 181, 107, 70), width=2)
    card.putalpha(mask)
    layer.alpha_composite(card, (x, y))
    return layer


def render_full_bleed(image: Image.Image, zoom: float, *, dim: float, blur: float) -> Image.Image:
    fitted = fit_image(image, (WIDTH, HEIGHT), zoom=zoom)
    fitted = fitted.filter(ImageFilter.GaussianBlur(blur))
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, int(255 * dim)))
    fitted.alpha_composite(overlay)
    return fitted


def fit_image(image: Image.Image, size: tuple[int, int], *, zoom: float) -> Image.Image:
    target_w, target_h = size
    image = image.convert("RGBA")
    scale = max(target_w / image.width, target_h / image.height) * zoom
    resized = image.resize((int(image.width * scale), int(image.height * scale)), Image.Resampling.LANCZOS)
    x = (resized.width - target_w) // 2
    y = (resized.height - target_h) // 2
    return resized.crop((x, y, x + target_w, y + target_h))


def draw_progress(draw: ImageDraw.ImageDraw, progress: float) -> None:
    left = 110
    top = 990
    width = 460
    draw.rounded_rectangle((left, top, left + width, top + 6), radius=3, fill=(255, 255, 255, 16))
    draw.rounded_rectangle((left, top, left + int(width * progress), top + 6), radius=3, fill=(*LIGHT_ORANGE, 220))


def load_font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def ease(value: float) -> float:
    return 0.5 - 0.5 * math.cos(math.pi * max(0.0, min(1.0, value)))


def smoothstep(edge0: float, edge1: float, value: float) -> float:
    if edge0 == edge1:
        return 1.0
    x = max(0.0, min(1.0, (value - edge0) / (edge1 - edge0)))
    return x * x * (3 - 2 * x)


if __name__ == "__main__":
    main()
