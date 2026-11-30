import { unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { PPTX_BOX_WIDTH_PT, PPTX_FONT_PT, pptxCalibri } from "../../../../scripts/essais/fabriques/office.mjs";

const dec = (b: Uint8Array) => new TextDecoder().decode(b);

describe("fabrique Office (OH1, D26)", () => {
  it("pptxCalibri : 11 parties, une diapositive, zone sans marge ni réduction, Calibri 24 pt fr-FR, un <a:p> par paragraphe", () => {
    const z = unzipSync(pptxCalibri(zipSync, [["un deux", "trois"], ["a < b & c"]]));
    expect(Object.keys(z).sort()).toEqual([
      "[Content_Types].xml", "_rels/.rels", "ppt/_rels/presentation.xml.rels", "ppt/presentation.xml",
      "ppt/slideLayouts/_rels/slideLayout1.xml.rels", "ppt/slideLayouts/slideLayout1.xml",
      "ppt/slideMasters/_rels/slideMaster1.xml.rels", "ppt/slideMasters/slideMaster1.xml",
      "ppt/slides/_rels/slide1.xml.rels", "ppt/slides/slide1.xml", "ppt/theme/theme1.xml",
    ]);
    const slide = dec(z["ppt/slides/slide1.xml"]!);
    expect(slide).toContain('<a:bodyPr wrap="square" lIns="0" rIns="0" tIns="0" bIns="0"><a:noAutofit/></a:bodyPr>');
    expect(slide.match(/<a:latin typeface="Calibri"\/>/g)).toHaveLength(2);
    expect(slide.match(/<a:p>/g)).toHaveLength(2);
    expect(slide).toContain("<a:t>un deux trois</a:t>");
    expect(slide).toContain("<a:t>a &lt; b &amp; c</a:t>");
    expect(slide).toContain('lang="fr-FR" sz="2400"');
    expect(dec(z["ppt/theme/theme1.xml"]!)).toContain('<a:minorFont><a:latin typeface="Calibri"/>');
    expect([PPTX_BOX_WIDTH_PT, PPTX_FONT_PT]).toEqual([648, 24]);
  });
});
