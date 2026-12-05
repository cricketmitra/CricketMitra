import os
import math
from PIL import Image, ImageDraw

def create_brand_icon(size=1024):
    # Render at 4x for extreme supersampling crispness
    canvas_size = size * 2
    img = Image.new('RGBA', (canvas_size, canvas_size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # 1. Base squircle with stadium emerald gradient
    # Rounded rectangle corners
    corner_radius = int(canvas_size * 0.22)
    
    # Draw background squircle
    draw.rounded_rectangle(
        [(0, 0), (canvas_size, canvas_size)],
        radius=corner_radius,
        fill=(16, 45, 36, 255) # Deep emerald
    )

    # Draw border
    border_width = int(canvas_size * 0.02)
    draw.rounded_rectangle(
        [(border_width, border_width), (canvas_size - border_width, canvas_size - border_width)],
        radius=corner_radius - border_width,
        outline=(22, 163, 106, 200), # Turf green
        width=border_width
    )

    # 2. Cricket Stumps
    stump_w = int(canvas_size * 0.032)
    stump_h = int(canvas_size * 0.40)
    stump_y = int(canvas_size * 0.35)

    # Left, Middle, Right stumps
    cx = canvas_size // 2
    spacing = int(canvas_size * 0.12)
    
    stump_color = (255, 255, 255, 240)
    for offset in [-spacing, 0, spacing]:
        x = cx + offset - stump_w // 2
        draw.rounded_rectangle(
            [(x, stump_y), (x + stump_w, stump_y + stump_h)],
            radius=stump_w // 2,
            fill=stump_color
        )

    # Bails on top
    bail_h = int(canvas_size * 0.022)
    bail_y = stump_y - bail_h - int(canvas_size * 0.01)
    bail_w = int(spacing * 2.3)
    draw.rounded_rectangle(
        [(cx - bail_w // 2, bail_y), (cx + bail_w // 2, bail_y + bail_h)],
        radius=bail_h // 2,
        fill=(244, 185, 66, 255) # Gold
    )

    # Stumps crease line
    crease_y = stump_y + stump_h
    crease_w = int(spacing * 2.6)
    draw.line(
        [(cx - crease_w // 2, crease_y), (cx + crease_w // 2, crease_y)],
        fill=(244, 185, 66, 255),
        width=int(canvas_size * 0.012)
    )

    # 3. Dynamic speed arc
    arc_box = [
        int(canvas_size * 0.15),
        int(canvas_size * 0.20),
        int(canvas_size * 0.85),
        int(canvas_size * 0.85)
    ]
    draw.arc(
        arc_box,
        start=190,
        end=340,
        fill=(22, 163, 106, 255),
        width=int(canvas_size * 0.025)
    )

    # 4. Cricket Ball
    ball_r = int(canvas_size * 0.11)
    ball_cx = int(canvas_size * 0.72)
    ball_cy = int(canvas_size * 0.36)

    # Ball shadow
    draw.ellipse(
        [(ball_cx - ball_r - 4, ball_cy - ball_r - 4), (ball_cx + ball_r + 4, ball_cy + ball_r + 4)],
        fill=(0, 0, 0, 80)
    )

    # Ball body (Cricket Red)
    draw.ellipse(
        [(ball_cx - ball_r, ball_cy - ball_r), (ball_cx + ball_r, ball_cy + ball_r)],
        fill=(220, 38, 38, 255) # Red-600
    )

    # Ball shine
    shine_r = int(ball_r * 0.6)
    draw.ellipse(
        [(ball_cx - int(ball_r * 0.6), ball_cy - int(ball_r * 0.6)), (ball_cx - int(ball_r * 0.6) + shine_r, ball_cy - int(ball_r * 0.6) + shine_r)],
        fill=(255, 255, 255, 60)
    )

    # Seam line
    draw.arc(
        [(ball_cx - ball_r, ball_cy - ball_r), (ball_cx + ball_r, ball_cy + ball_r)],
        start=220,
        end=40,
        fill=(255, 255, 255, 230),
        width=int(canvas_size * 0.01)
    )

    # 5. Victory star at apex
    star_cy = int(canvas_size * 0.17)
    star_r = int(canvas_size * 0.045)
    
    star_points = []
    for i in range(10):
        angle = i * (math.pi / 5) - (math.pi / 2)
        r = star_r if i % 2 == 0 else star_r * 0.45
        star_points.append((cx + r * math.cos(angle), star_cy + r * math.sin(angle)))
    draw.polygon(star_points, fill=(244, 185, 66, 255))

    # Downscale with high quality Lanczos filter
    final_img = img.resize((size, size), Image.Resampling.LANCZOS)
    return final_img

def main():
    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    public_dir = os.path.join(repo_root, 'apps', 'web', 'public')
    app_dir = os.path.join(repo_root, 'apps', 'web', 'src', 'app')
    os.makedirs(public_dir, exist_ok=True)
    os.makedirs(app_dir, exist_ok=True)

    print('Generating high-resolution icon master...')
    icon_512 = create_brand_icon(512)
    icon_512.save(os.path.join(public_dir, 'icon-512.png'), 'PNG')
    print(' Saved icon-512.png')

    icon_192 = icon_512.resize((192, 192), Image.Resampling.LANCZOS)
    icon_192.save(os.path.join(public_dir, 'icon-192.png'), 'PNG')
    print(' Saved icon-192.png')

    icon_180 = icon_512.resize((180, 180), Image.Resampling.LANCZOS)
    icon_180.save(os.path.join(public_dir, 'apple-touch-icon.png'), 'PNG')
    print(' Saved apple-touch-icon.png')

    # Multi-resolution favicon.ico (16, 32, 48)
    icon_48 = icon_512.resize((48, 48), Image.Resampling.LANCZOS)
    icon_32 = icon_512.resize((32, 32), Image.Resampling.LANCZOS)
    icon_16 = icon_512.resize((16, 16), Image.Resampling.LANCZOS)

    icon_48.save(
        os.path.join(public_dir, 'favicon.ico'),
        format='ICO',
        sizes=[(16, 16), (32, 32), (48, 48)],
        append_images=[icon_32, icon_16]
    )
    print(' Saved public/favicon.ico')

    # Also place in apps/web/src/app/ for Next.js App Router auto-detection
    icon_48.save(
        os.path.join(app_dir, 'favicon.ico'),
        format='ICO',
        sizes=[(16, 16), (32, 32), (48, 48)],
        append_images=[icon_32, icon_16]
    )
    print(' Saved src/app/favicon.ico')

    print('\nAll favicons generated successfully!')

if __name__ == '__main__':
    main()
