import "server-only";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type RGB } from "pdf-lib";
import { formatDateTime } from "@/lib/format";
import { STATES } from "@/lib/reference";
import { DATA_NOTES, show, type Block, type Value } from "@/lib/reports/blocks";
import type { Report } from "@/lib/reports/build";

// Draws a report's blocks on A4 pages with pdf-lib, which is plain JavaScript: no browser, no font
// files and nothing to install on the server.

const PAGE = { width: 595.28, height: 841.89 };
const MARGIN = 40;
const FOOTER = 34;
const WIDTH = PAGE.width - MARGIN * 2;

const INK = rgb(0.1, 0.1, 0.1);
const MUTED = rgb(0.29, 0.32, 0.38);
const LINE = rgb(0.72, 0.75, 0.8);
const PANEL = rgb(0.95, 0.96, 0.98);
const NAVY = rgb(0.043, 0.165, 0.357);
const WHITE = rgb(1, 1, 1);
/** The page's three chart colours, checked for colour blindness and contrast on white. */
const SERIES = [rgb(0.122, 0.373, 0.749), rgb(0.82, 0.345, 0.059), rgb(0.039, 0.608, 0.478)];

/** Standard PDF fonts hold Western letters only. "Rs" replaces the rupee sign, and "?" any other script. */
function plain(text: string, font: PDFFont): string {
  const simple = text.replaceAll("₹", "Rs ").replace(/\s/g, " ");
  try {
    font.encodeText(simple);
    return simple;
  } catch {
    const allowed = new Set(font.getCharacterSet());
    return [...simple.normalize("NFC")].map((char) => (allowed.has(char.codePointAt(0) ?? 0) ? char : "?")).join("");
  }
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  const fits = (candidate: string) => font.widthOfTextAtSize(candidate, size) <= width;
  for (const word of plain(text, font).split(" ")) {
    if (fits(line ? `${line} ${word}` : word)) {
      line = line ? `${line} ${word}` : word;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const char of word) {
      if (line && !fits(line + char)) {
        lines.push(line);
        line = "";
      }
      line += char;
    }
  }
  return [...lines, line];
}

const numeric = (value: Value) => (typeof value === "number" ? value : 0);
const mix = (share: number): RGB => {
  // Pale to mid blue, so dark text stays readable on every cell.
  const at = (from: number, to: number) => from + (to - from) * share;
  return rgb(at(1, 0.52), at(1, 0.73), at(1, 0.95));
};

export async function renderPdf(report: Report): Promise<Uint8Array<ArrayBuffer>> {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  doc.setTitle(`EquiSkill: ${report.title}`);
  doc.setAuthor("EquiSkill");
  doc.setSubject("Student demonstration project. Not an official government document.");
  doc.setLanguage("en-IN");
  doc.setCreationDate(report.generatedAt);

  let page = doc.addPage([PAGE.width, PAGE.height]);
  /** Distance from the bottom of the page to the next free line. */
  let y = PAGE.height - MARGIN;

  const newPage = () => {
    page = doc.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - MARGIN;
  };
  const need = (height: number) => {
    if (y - height < MARGIN + FOOTER) newPage();
  };
  const put = (text: string, x: number, top: number, size: number, font = regular, color = INK) =>
    page.drawText(plain(text, font), { x, y: top - size, size, font, color });
  const paragraph = (text: string, size = 9, font = regular, color = INK, after = 6) => {
    for (const line of wrap(text, font, size, WIDTH)) {
      need(size * 1.4);
      put(line, MARGIN, y, size, font, color);
      y -= size * 1.4;
    }
    y -= after;
  };
  const heading = (text: string, keepWith = 90) => {
    y -= 8;
    need(24 + keepWith);
    put(text, MARGIN, y, 13, bold, NAVY);
    y -= 18;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + WIDTH, y }, thickness: 1, color: NAVY });
    y -= 10;
  };
  const blockTitle = (text: string, keepWith: number) => {
    need(16 + keepWith);
    put(text, MARGIN, y, 10, bold);
    y -= 16;
  };

  /** A bordered grid. The heading row repeats on every page. */
  function grid(columns: { label: string; width: number }[], rows: { text: string; fill?: RGB; bold?: boolean }[][], size = 7.5) {
    const pad = 4;
    const drawRow = (cells: { text: string; fill?: RGB; bold?: boolean }[], isHead: boolean) => {
      const lines = cells.map((cell, i) => wrap(cell.text, isHead || cell.bold ? bold : regular, size, columns[i].width - pad * 2));
      const height = Math.max(...lines.map((cell) => cell.length)) * size * 1.25 + pad * 2;
      if (y - height < MARGIN + FOOTER) {
        newPage();
        if (!isHead) drawRow(columns.map(({ label }) => ({ text: label })), true);
      }
      let x = MARGIN;
      cells.forEach((cell, i) => {
        page.drawRectangle({ x, y: y - height, width: columns[i].width, height, color: isHead ? NAVY : (cell.fill ?? WHITE), borderColor: LINE, borderWidth: 0.5 });
        lines[i].forEach((line, n) => put(line, x + pad, y - pad - n * size * 1.25, size, isHead || cell.bold ? bold : regular, isHead ? WHITE : INK));
        x += columns[i].width;
      });
      y -= height;
    };
    need(50);
    drawRow(columns.map(({ label }) => ({ text: label })), true);
    for (const row of rows) drawRow(row, false);
    y -= 6;
  }

  function kpis(items: Extract<Block, { kind: "kpis" }>["items"]) {
    const perRow = 3;
    const gap = 8;
    const width = (WIDTH - gap * (perRow - 1)) / perRow;
    for (let i = 0; i < items.length; i += perRow) {
      need(58);
      items.slice(i, i + perRow).forEach((item, n) => {
        const x = MARGIN + n * (width + gap);
        page.drawRectangle({ x, y: y - 50, width, height: 50, color: PANEL, borderColor: LINE, borderWidth: 0.5 });
        page.drawRectangle({ x, y: y - 2.5, width, height: 2.5, color: NAVY });
        put(item.label, x + 6, y - 8, 8, bold);
        put(item.value, x + 6, y - 19, 14, bold, NAVY);
        if (item.note) put(wrap(item.note, regular, 6.5, width - 12)[0], x + 6, y - 38, 6.5, regular, MUTED);
      });
      y -= 58;
    }
    y -= 4;
  }

  function legend(names: string[]) {
    let x = MARGIN;
    names.forEach((name, i) => {
      page.drawRectangle({ x, y: y - 8, width: 8, height: 8, color: SERIES[i] });
      put(name, x + 12, y, 8);
      x += 24 + regular.widthOfTextAtSize(plain(name, regular), 8);
    });
    y -= 16;
  }

  function bars(rows: { label: string; values: Value[] }[], format: Extract<Block, { kind: "bars" }>["format"]) {
    const labelWidth = 170;
    const track = WIDTH - labelWidth - 60;
    const max = Math.max(format === "percent" ? 100 : 0, ...rows.flatMap((row) => row.values.map(numeric))) || 1;
    for (const row of rows) {
      const lines = wrap(row.label, regular, 8, labelWidth - 8);
      const height = Math.max(lines.length * 10, row.values.length * 10) + 5;
      need(height);
      lines.forEach((line, i) => put(line, MARGIN, y - i * 10, 8));
      row.values.forEach((value, i) => {
        const length = (numeric(value) / max) * track;
        const top = y - i * 10;
        if (length > 0) page.drawRectangle({ x: MARGIN + labelWidth, y: top - 8.5, width: length, height: 8, color: SERIES[i] });
        put(show(value, format), MARGIN + labelWidth + length + 4, top, 8);
      });
      y -= height;
    }
    y -= 4;
  }

  function lines(block: Extract<Block, { kind: "series" }>) {
    const height = 130;
    need(height + 30);
    const values = block.rows.flatMap((row) => row.values.map(numeric));
    const rough = block.format === "percent" ? 100 : Math.max(4, ...values);
    const step = Math.ceil(rough / 4);
    const max = step * 4;
    const left = MARGIN + 30;
    const plotWidth = WIDTH - 40;
    const bottom = y - height;
    for (let i = 0; i <= 4; i++) {
      const at = bottom + (height * i) / 4;
      page.drawLine({ start: { x: left, y: at }, end: { x: left + plotWidth, y: at }, thickness: 0.4, color: LINE });
      put(show(step * i, block.format), MARGIN, at + 4, 7, regular, MUTED);
    }
    const xOf = (i: number) => left + (block.rows.length === 1 ? plotWidth / 2 : (plotWidth * i) / (block.rows.length - 1));
    const yOf = (value: number) => bottom + (height * value) / max;
    const every = Math.ceil(block.rows.length / 10);
    block.rows.forEach((row, i) => {
      if (i % every === 0) put(row.label, Math.min(xOf(i) - 13, MARGIN + WIDTH - 28), bottom - 4, 7, regular, MUTED);
      row.values.forEach((value, n) => {
        if (typeof value !== "number") return;
        const next = block.rows[i + 1]?.values[n];
        if (typeof next === "number") {
          page.drawLine({ start: { x: xOf(i), y: yOf(value) }, end: { x: xOf(i + 1), y: yOf(next) }, thickness: 1.5, color: SERIES[n] });
        }
        page.drawCircle({ x: xOf(i), y: yOf(value), size: 1.8, color: SERIES[n] });
      });
    });
    y = bottom - 22;
  }

  /** The width a column needs so that no ordinary word is split. */
  const longestWord = (cells: string[], size: number) =>
    Math.min(110, Math.max(...cells.flatMap((cell) => plain(cell, bold).split(" ")).map((word) => bold.widthOfTextAtSize(word, size))) + 9);

  function table(block: Extract<Block, { kind: "table" }>) {
    const texts = block.rows.map((row) => row.map((cell, i) => (block.columns[i].format ? show(cell as Value, block.columns[i].format) : String(cell))));
    // Text columns share the room the figures leave, by how long their text is.
    const isText = block.columns.map(({ format }) => !format);
    const figure = Math.min(62, (WIDTH * 0.62) / Math.max(1, isText.filter((text) => !text).length));
    const weights = block.columns.map((column, i) => (isText[i] ? Math.min(34, Math.max(9, column.label.length, ...texts.map((row) => row[i].length))) : 0));
    const room = WIDTH - figure * isText.filter((text) => !text).length;
    // First give each text column its longest word, then share what is left.
    const least = block.columns.map(({ label }, i) => (isText[i] ? longestWord([label, ...texts.map((row) => row[i])], 7.5) : 0));
    const spare = Math.max(0, room - least.reduce((a, b) => a + b, 0));
    const sum = weights.reduce((a, b) => a + b, 0) || 1;
    grid(
      block.columns.map(({ label }, i) => ({ label, width: isText[i] ? least[i] + (spare * weights[i]) / sum : figure })),
      texts.map((row) => row.map((text, i) => ({ text, bold: i === 0 }))),
    );
  }

  function heat(block: Extract<Block, { kind: "heat" }>) {
    const labelWidth = 92;
    const width = (WIDTH - labelWidth) / block.columns.length;
    const max = block.format === "percent" ? 100 : Math.max(1, ...block.rows.flatMap((row) => row.values.map(numeric)));
    grid(
      [{ label: block.heading, width: labelWidth }, ...block.columns.map((label) => ({ label, width }))],
      block.rows.map((row) => [
        { text: row.label, bold: true },
        ...row.values.map((value) => ({ text: show(value, block.format), fill: typeof value === "number" ? mix(value / max) : PANEL })),
      ]),
      Math.max(5, Math.min(7.5, (7.5 * (width - 9)) / (longestWord(block.columns, 7.5) - 9))),
    );
  }

  function draw(block: Block) {
    switch (block.kind) {
      case "kpis":
        return kpis(block.items);
      case "note":
        need(30);
        paragraph(block.title, 9, bold, INK, block.text ? 0 : 8);
        return block.text && paragraph(block.text, 9, regular, INK, 8);
      case "bars":
        blockTitle(block.title, 40);
        bars(block.rows.map(({ label, value }) => ({ label, values: [value] })), block.format);
        break;
      case "series":
        blockTitle(block.title, block.shape === "line" ? 180 : 50);
        legend(block.names);
        if (block.shape === "line") lines(block);
        else bars(block.rows, block.format);
        break;
      case "heat":
        blockTitle(block.title, 60);
        heat(block);
        break;
      case "table":
        blockTitle(block.title, 60);
        table(block);
        break;
    }
    if (block.note) paragraph(block.note, 7.5, regular, MUTED, 10);
    else y -= 6;
  }

  // Front matter
  page.drawRectangle({ x: 0, y: PAGE.height - 92, width: PAGE.width, height: 92, color: NAVY });
  put("Government of Maharashtra: Problem Statement PS 26135", MARGIN, PAGE.height - 18, 11, bold, WHITE);
  put("Student demonstration by EquiSkill. Not an official government document, and not endorsed.", MARGIN, PAGE.height - 34, 9, regular, WHITE);
  put(report.title, MARGIN, PAGE.height - 56, 20, bold, WHITE);
  y = PAGE.height - 106;
  if (report.sampleData) paragraph("This site is in demonstration mode, so the figures include sample data.", 9, bold, INK, 4);
  grid(
    [{ label: "Filter", width: 130 }, { label: "Applied", width: WIDTH - 130 }],
    [...report.labels, ["Generated", `${formatDateTime(report.generatedAt.toISOString())} (Indian time)`]].map(([name, value]) => [{ text: name, bold: true }, { text: value }]),
    8.5,
  );
  paragraph("Totals only: no names or contact details, and figures about fewer than 5 people are hidden.", 8, regular, MUTED, 2);

  for (const section of report.sections) {
    heading(section.title);
    if (section.intro) paragraph(section.intro, 8.5);
    for (const block of section.blocks) draw(block);
  }

  heading("Recommendations");
  if (report.recommendations.length === 0) {
    paragraph("No rule fired for these filters.", 9);
  } else {
    const shortened = report.recommendationTotal > report.recommendations.length
      ? `The first ${report.recommendations.length} of ${report.recommendationTotal}, by priority score. ` : "";
    paragraph(`${shortened}Made by fixed rules from the figures for these filters, not by an AI model. Each one gives the figure and limit behind it.`, 8.5);
    grid(
      [{ label: "Priority", width: 48 }, { label: "Recommendation", width: 135 }, { label: "Why", width: 172 }, { label: "Next step", width: WIDTH - 355 }],
      report.recommendations.map((item) => [
        { text: `${item.priority} (${item.score})`, bold: true },
        { text: `${item.title}. ${[item.category, item.state && STATES[item.state], item.sector].filter(Boolean).join(", ")}` },
        { text: item.why },
        { text: item.action },
      ]),
    );
  }

  heading("Limits of these figures");
  for (const note of DATA_NOTES) paragraph(note, 8.5, regular, INK, 4);

  const pages = doc.getPages();
  pages.forEach((sheet, i) => {
    sheet.drawLine({ start: { x: MARGIN, y: MARGIN + 14 }, end: { x: MARGIN + WIDTH, y: MARGIN + 14 }, thickness: 0.5, color: LINE });
    sheet.drawText(`EquiSkill, ${report.title}. Student demonstration, not an official government document.`, { x: MARGIN, y: MARGIN, size: 7.5, font: regular, color: MUTED });
    const number = `Page ${i + 1} of ${pages.length}`;
    sheet.drawText(number, { x: MARGIN + WIDTH - regular.widthOfTextAtSize(number, 7.5), y: MARGIN, size: 7.5, font: regular, color: MUTED });
  });
  return new Uint8Array(await doc.save());
}
