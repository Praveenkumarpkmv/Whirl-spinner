#!/usr/bin/env python3
"""Generate a native PowerPoint (.pptx) deck for the Whirl project.
Usage:
  pip install python-pptx
  python3 scripts/build_pptx.py
Outputs Whirl-Presentation.pptx in the project root.
"""
from pathlib import Path
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN

BG_CREAM = RGBColor(0xF6, 0xF5, 0xEE)
BG_DARK = RGBColor(0x11, 0x0D, 0x0A)
CARD_CREAM = RGBColor(0xFF, 0xFC, 0xE5)
CARD_DARK = RGBColor(0x1C, 0x16, 0x12)
INK_DARK = RGBColor(0x1C, 0x1B, 0x17)
INK_LIGHT = RGBColor(0xF6, 0xEF, 0xE6)
MUTED_DARK = RGBColor(0x6B, 0x68, 0x59)
MUTED_LIGHT = RGBColor(0xB9, 0xA4, 0x95)
GREEN = RGBColor(0x14, 0xA4, 0x60)
COPPER = RGBColor(0xE8, 0x85, 0x52)

SLIDES = [
    ("whirl.", "Precision Kinetic E-Commerce & Interactive Studio", True, [
        ("Full-Stack Portfolio Architecture", [
            "Zero-framework SPA (HTML5, CSS Grid/Themes, Vanilla JS)",
            "Node.js REST API + Vercel Serverless deployment",
            "MongoDB Atlas persistence across 8 collections",
            "Gmail SMTP automated invoicing & Admin Command Center"
        ]),
    ]),
    ("Storefront & Curated Catalog", "30 spinners across 11 shapes, 10 finishes & 6 live themes", False, [
        ("Catalog & Discovery", [
            "30 studio-photographed models priced under ₹1,000 INR",
            "10 metallic/anodized finishes & 4 live currencies (INR/USD/EUR/GBP)",
            "Cmd+K / '/' instant search, multi-facet filters & Quick View"
        ]),
        ("Themes & Social Proof", [
            "6 live themes: Plaster, Soot, Neon, Aurora, Terminal, Blueprint",
            "MongoDB-backed ratings with '✓ Verified buyer' badges"
        ]),
    ]),
    ("Interactive Physics & Web Audio", "Try every spinner before you buy at 60fps", False, [
        ("Hero Stage & Audio", [
            "Drag, flick, or keyboard spin with real-time RPM & glide decay",
            "Oil: Dry / Oiled bearing lubrication simulation",
            "Procedural Web Audio bearing synthesis (zero MP3 assets)",
            "Break 600 RPM to unlock an HMAC-signed 10% bag reward"
        ]),
        ("Engineering Suite", [
            "Compare Spin-Off head-to-head race & Lab Decay Simulator",
            "True-Scale Blueprint Size Guide & Detail Mini-Stage lighting"
        ]),
    ]),
    ("3D Visual Craft & Motion", "GPU-composited SVG architecture and exploded anatomy", True, [
        ("3D Assembly Loader & Exploded View", [
            "3D flagship pavilion assembly loading screen (translate3d + wireframe trace)",
            "Interactive 3D Exploded Anatomy inspecting bearing races, balls & caps",
            "Live Engraving Cap Preview updating SVG initials in real time",
            "Offline-capable PWA Service Worker & clean URL routing"
        ]),
    ]),
    ("Smart Cart, Checkout & Payment Page", "Conversion-ready shopping and hosted sandbox gateway", False, [
        ("Bag & Pricing Engine", [
            "Build-a-Trio 15% bundle discount & stackable promo codes",
            "Gift wrap tiers, custom engraving & live server quote API"
        ]),
        ("Hosted Payment Experience", [
            "Pay Online (UPI/QR, Card, Net Banking tabs) or Cash on Delivery",
            "Stripe Checkout & Razorpay Payment Links + webhook handlers ready"
        ]),
    ]),
    ("Post-Purchase, Delivery & PDF Invoices", "Real-time fulfillment visibility and self-service", False, [
        ("Tracking & Self-Service", [
            "Admin-controlled 4-stage animated tracker with 8s live sync",
            "Zero-CDN 2x Retina A4 PDF invoice generator (%PDF-1.4)",
            "1-click 'Buy again' reorder & unshipped order cancellation"
        ]),
    ]),
    ("Gmail SMTP & Idempotent Emails", "Complete HTML + text invoices delivered without duplicates", False, [
        ("Pipeline Highlights", [
            "Automatically retrieves logged-in buyer's MongoDB email",
            "Atomic MongoDB claim lock prevents duplicate confirmation emails",
            "Includes Order ID, items, unit prices, discounts, tax, total & shipping",
            "Stores delivery status (sent, provider, sentAt) in MongoDB"
        ]),
    ]),
    ("Admin Command Center (#admin)", "Full-access 6-tab store operations suite", True, [
        ("Operations & Studio Tools", [
            "Overview: 5 KPIs, 7-day SVG revenue area chart & status donut ring",
            "Orders: bulk status updates, CSV export, tracking & resend invoice",
            "New Drop Studio: live rotating spinner preview + variant stock editor",
            "Customers, Reviews & Inbox: role promotion, moderation & tickets"
        ]),
    ]),
    ("Security, Auth & Test Coverage", "Production hardening from passwords to webhooks", False, [
        ("Security & Testing", [
            "scrypt salted password hashes, HMAC tokens & HttpOnly cookies",
            "6-digit Email OTP login/reset, strict CSP, CORS & rate limiting",
            "tests/api.test.js (incl. live TCP Nodemailer SMTP handshake)",
            "tests/atlas.test.js (live MongoDB Atlas CRUD, webhooks & admin)"
        ]),
    ]),
]

def set_bg(slide, color):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color

def main():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    for idx, (title, subtitle, dark, cards) in enumerate(SLIDES, 1):
        sl = prs.slides.add_slide(blank)
        set_bg(sl, BG_DARK if dark else BG_CREAM)
        ink = INK_LIGHT if dark else INK_DARK
        mut = MUTED_LIGHT if dark else MUTED_DARK
        accent = COPPER if dark else GREEN
        card_bg = CARD_DARK if dark else CARD_CREAM

        # Header brand
        tb = sl.shapes.add_textbox(Inches(0.7), Inches(0.4), Inches(4), Inches(0.5))
        p = tb.text_frame.paragraphs[0]
        r = p.add_run()
        r.text = f"whirl.   ·   {idx}/{len(SLIDES)}"
        r.font.size = Pt(14)
        r.font.bold = True
        r.font.color.rgb = accent

        # Title + subtitle
        tbox = sl.shapes.add_textbox(Inches(0.7), Inches(1.0), Inches(11.9), Inches(1.4))
        tf = tbox.text_frame
        tf.word_wrap = True
        p1 = tf.paragraphs[0]
        r1 = p1.add_run()
        r1.text = title
        r1.font.size = Pt(36 if idx > 1 else 46)
        r1.font.bold = True
        r1.font.color.rgb = ink

        p2 = tf.add_paragraph()
        p2.space_before = Pt(6)
        r2 = p2.add_run()
        r2.text = subtitle
        r2.font.size = Pt(16)
        r2.font.color.rgb = mut

        # Cards
        cols = len(cards)
        gap = 0.35
        total_w = 11.9
        card_w = (total_w - gap * (cols - 1)) / cols
        for c_i, (ctitle, bullets) in enumerate(cards):
            left = 0.7 + c_i * (card_w + gap)
            shape = sl.shapes.add_shape(1, Inches(left), Inches(2.55), Inches(card_w), Inches(4.2))
            shape.fill.solid()
            shape.fill.fore_color.rgb = card_bg
            shape.line.color.rgb = RGBColor(0x3A, 0x2B, 0x22) if dark else RGBColor(0xD5, 0xD3, 0xC6)

            ctf = shape.text_frame
            ctf.word_wrap = True
            ctf.margin_left = Inches(0.28)
            ctf.margin_right = Inches(0.28)
            ctf.margin_top = Inches(0.24)
            cp0 = ctf.paragraphs[0]
            cr0 = cp0.add_run()
            cr0.text = ctitle
            cr0.font.size = Pt(18)
            cr0.font.bold = True
            cr0.font.color.rgb = accent

            for b in bullets:
                bp = ctf.add_paragraph()
                bp.space_before = Pt(10)
                br = bp.add_run()
                br.text = f"•  {b}"
                br.font.size = Pt(14)
                br.font.color.rgb = ink

    out = Path(__file__).resolve().parent.parent / "Whirl-Presentation.pptx"
    prs.save(out)
    print(f"Created {out}")

if __name__ == "__main__":
    main()
