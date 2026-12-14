"""Streamlit entry point for the storage systems product site."""

from base64 import b64encode
from pathlib import Path

import streamlit as st
from jinja2 import Environment, FileSystemLoader, StrictUndefined
from streamlit import runtime
from streamlit.components.v1 import html as legacy_iframe

titles = {
    "home": "首页",
    "plates": "板材库",
    "profiles": "型材库",
    "materials": "物料库",
    "partners": "渠道合作",
}
product = st.query_params.get("product", "home")
if product not in titles:
    product = "home"

patents = {
    "plates": {
        "name": "一种立体式板材存放架",
        "number": "ZL 2025 2 2002911.4",
        "announcement": "CN 224603803 U",
    },
    "profiles": {
        "name": "一种立体式型材存取库",
        "number": "ZL 2025 2 2002910.X",
        "announcement": "CN 224603802 U",
    },
}
section = st.query_params.get("view", "")
if section not in ("demo", "patent", "films", "inventory"):
    section = ""
section_title = "工业立体仓储系统" if product == "home" else titles[product]
page_title = f"{section_title} | 青岛物探机械工程有限公司"
st.set_page_config(page_title=page_title, layout="wide")
st.markdown(
    """
    <style>
      [data-testid="stAppViewContainer"], [data-testid="stApp"] { background: #ffffff; }
      [data-testid="stHeader"], footer { display: none; }
      .block-container { max-width: none !important; padding: 0 !important; }
      .block-container [data-testid="stVerticalBlock"] { gap: 0; }
      .block-container iframe { display: block; }
    </style>
    """,
    unsafe_allow_html=True,
)

assets = Path(__file__).resolve().parent / "component"
templates = Environment(
    loader=FileSystemLoader(assets),
    autoescape=True,
    undefined=StrictUndefined,
)


def media(name):
    path = assets / "media" / name
    if path.suffix == ".mp4":
        # Register with Streamlit so the browser can stream and seek on demand.
        manager = runtime.get_instance().media_file_mgr
        return manager.add(str(path), "video/mp4", f"film-{name}")
    encoded = b64encode(path.read_bytes()).decode("ascii")
    return f"data:image/webp;base64,{encoded}"


header = templates.get_template("header.html").render(product=product, titles=titles)
st.markdown(header, unsafe_allow_html=True)
scripts = []
if product == "home":
    scripts.append("home.js")
elif product != "partners":
    scripts.extend(["depth.js", "scene.js"])
    if product == "profiles":
        scripts.append("profiles.js")
    scripts.append("materials.js" if product == "materials" else "app.js")
    if product == "materials":
        scripts.append("inventory.js")
scripts.append("site.js")
page = templates.get_template("index.html").render(
    product=product,
    title=page_title,
    section=section,
    patents=patents,
    patent=patents.get(product),
    media=media,
    styles=(assets / "style.css").read_text(encoding="utf-8"),
    scripts=[(assets / name).read_text(encoding="utf-8") for name in scripts],
)

if hasattr(st, "iframe"):
    st.iframe(page, height=840)
else:
    legacy_iframe(page, height=840, scrolling=True)
