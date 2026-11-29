// Fabrique du .pptx d'essai d'OH1 (D26) : port de la fabrique Rust des tests (`office.rs`, `pptx()`), une diapositive,
// une zone de texte à retour automatique sans réduction (`noAutofit`), marges nulles, Calibri 24 pt, langue fr-FR,
// aucune césure. ZIP injecté (zipSync de fflate). Aucun fichier suivi, aucun téléchargement.
const enc = (s) => new TextEncoder().encode(s);
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const CT = "http://schemas.openxmlformats.org/package/2006/content-types";
const PR = "http://schemas.openxmlformats.org/package/2006/relationships";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const A = "http://schemas.openxmlformats.org/drawingml/2006/main";
const P = "http://schemas.openxmlformats.org/presentationml/2006/main";
const NS = `xmlns:a="${A}" xmlns:r="${R}" xmlns:p="${P}"`;
const DEFAULTS = '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>';

/** Zone de texte, en EMU (12 700 par point) : à 0,5 pouce du bord, 9 pouces de large. */
export const PPTX_BOX = Object.freeze({ x: 457200, y: 457200, cx: 8229600, cy: 5943600 });
/** Largeur de la zone en points (648), à laquelle l'essai compose les lignes. */
export const PPTX_BOX_WIDTH_PT = PPTX_BOX.cx / 12700;
export const PPTX_FONT_PT = 24;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const rels = (items) => `${XML}<Relationships xmlns="${PR}">${items.map(([id, kind, target]) => `<Relationship Id="${id}" Type="${R}/${kind}" Target="${target}"/>`).join("")}</Relationships>`;
const types = (o) => `${XML}<Types xmlns="${CT}">${DEFAULTS}${o.map(([part, ct]) => `<Override PartName="${part}" ContentType="${ct}"/>`).join("")}</Types>`;
const tree = (shapes) => `<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${shapes}</p:spTree></p:cSld>`;
const pml = (kind) => `application/vnd.openxmlformats-officedocument.presentationml.${kind}+xml`;

/** Thème minimal exigé par PowerPoint et LibreOffice Impress ; polices du thème : Calibri. */
function theme() {
  const scheme = '<a:clrScheme name="C"><a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F497D"/></a:dk2><a:lt2><a:srgbClr val="EEECE1"/></a:lt2><a:accent1><a:srgbClr val="4F81BD"/></a:accent1><a:accent2><a:srgbClr val="C0504D"/></a:accent2><a:accent3><a:srgbClr val="9BBB59"/></a:accent3><a:accent4><a:srgbClr val="8064A2"/></a:accent4><a:accent5><a:srgbClr val="4BACC6"/></a:accent5><a:accent6><a:srgbClr val="F79646"/></a:accent6><a:hlink><a:srgbClr val="0000FF"/></a:hlink><a:folHlink><a:srgbClr val="800080"/></a:folHlink></a:clrScheme>';
  const fonts = '<a:fontScheme name="F"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>';
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const line = `<a:ln w="9525">${fill}</a:ln>`;
  const effect = "<a:effectStyle><a:effectLst/></a:effectStyle>";
  return `${XML}<a:theme xmlns:a="${A}" name="T"><a:themeElements>${scheme}${fonts}<a:fmtScheme name="M"><a:fillStyleLst>${fill}${fill}${fill}</a:fillStyleLst><a:lnStyleLst>${line}${line}${line}</a:lnStyleLst><a:effectStyleLst>${effect}${effect}${effect}</a:effectStyleLst><a:bgFillStyleLst>${fill}${fill}${fill}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
}

/** Une diapositive 9 144 000 × 6 858 000 EMU ; une zone `PPTX_BOX` ; un paragraphe par élément de `paragraphs`, ses
 *  lignes prévues jointes par une espace, en Calibri `PPTX_FONT_PT`. */
export function pptxCalibri(zip, paragraphs) {
  const runs = paragraphs.map((lines) => `<a:p><a:pPr algn="l"/><a:r><a:rPr lang="fr-FR" sz="${PPTX_FONT_PT * 100}" dirty="0"><a:latin typeface="Calibri"/></a:rPr><a:t>${esc(lines.join(" "))}</a:t></a:r></a:p>`).join("");
  const box = `<p:sp><p:nvSpPr><p:cNvPr id="2" name="T"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${PPTX_BOX.x}" y="${PPTX_BOX.y}"/><a:ext cx="${PPTX_BOX.cx}" cy="${PPTX_BOX.cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" rIns="0" tIns="0" bIns="0"><a:noAutofit/></a:bodyPr><a:lstStyle/>${runs}</p:txBody></p:sp>`;
  const slide = `${XML}<p:sld ${NS}>${tree(box)}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
  const master = `${XML}<p:sldMaster ${NS}>${tree("")}<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`;
  const layout = `${XML}<p:sldLayout ${NS} type="blank">${tree("")}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
  const presentation = `${XML}<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="9144000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`;
  return zip({
    "[Content_Types].xml": enc(types([
      ["/ppt/presentation.xml", pml("presentation.main")],
      ["/ppt/slideMasters/slideMaster1.xml", pml("slideMaster")],
      ["/ppt/slideLayouts/slideLayout1.xml", pml("slideLayout")],
      ["/ppt/theme/theme1.xml", "application/vnd.openxmlformats-officedocument.theme+xml"],
      ["/ppt/slides/slide1.xml", pml("slide")],
    ])),
    "_rels/.rels": enc(rels([["rId1", "officeDocument", "ppt/presentation.xml"]])),
    "ppt/presentation.xml": enc(presentation),
    "ppt/_rels/presentation.xml.rels": enc(rels([["rId1", "slideMaster", "slideMasters/slideMaster1.xml"], ["rId2", "slide", "slides/slide1.xml"], ["rId3", "theme", "theme/theme1.xml"]])),
    "ppt/slideMasters/slideMaster1.xml": enc(master),
    "ppt/slideMasters/_rels/slideMaster1.xml.rels": enc(rels([["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"], ["rId2", "theme", "../theme/theme1.xml"]])),
    "ppt/slideLayouts/slideLayout1.xml": enc(layout),
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels": enc(rels([["rId1", "slideMaster", "../slideMasters/slideMaster1.xml"]])),
    "ppt/theme/theme1.xml": enc(theme()),
    "ppt/slides/slide1.xml": enc(slide),
    "ppt/slides/_rels/slide1.xml.rels": enc(rels([["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"]])),
  });
}
