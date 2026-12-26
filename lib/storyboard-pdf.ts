import { jsPDF } from "jspdf";

export type StoryboardPdfScene = {
  scene: number;
  title: string;
  description: string;
  visual_prompt?: string;
};

export function createStoryboardPdf(project: {
  title: string;
  prompt: string;
  storyboard: StoryboardPdfScene[];
}) {
  const doc = new jsPDF({ format: "a4", unit: "mm" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;
  const footerY = pageHeight - 12;
  const contentBottom = footerY - 9;
  let y = 22;

  function addPage() {
    doc.addPage();
    doc.setFillColor(17, 24, 39);
    doc.rect(0, 0, pageWidth, 14, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(226, 232, 240);
    doc.text("MOTION STUDIO  |  STORYBOARD", margin, 9);
    y = 24;
  }

  function ensureSpace(height: number) {
    if (y + height > contentBottom) {
      addPage();
    }
  }

  function addText(
    text: string,
    fontSize: number,
    color: [number, number, number],
    bold = false,
    gap = 2,
  ) {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text || "-", contentWidth) as string[];
    const lineHeight = fontSize * 0.42;

    for (const line of lines) {
      ensureSpace(lineHeight);
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.setFontSize(fontSize);
      doc.setTextColor(...color);
      doc.text(line, margin, y);
      y += lineHeight;
    }
    y += gap;
  }

  function addSectionHeading(text: string) {
    ensureSpace(12);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(37, 99, 235);
    doc.text(text.toUpperCase(), margin, y);
    y += 7;
  }

  doc.setFillColor(17, 24, 39);
  doc.rect(0, 0, pageWidth, 14, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(226, 232, 240);
  doc.text("MOTION STUDIO  |  STORYBOARD", margin, 9);

  addText(project.title, 22, [17, 24, 39], true, 1);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(107, 114, 128);
  doc.text(`Diekspor ${new Date().toLocaleDateString("id-ID")}`, margin, y);
  y += 10;

  addSectionHeading("Prompt Project");
  addText(project.prompt, 11, [55, 65, 81], false, 5);

  addSectionHeading("Storyboard");
  if (project.storyboard.length === 0) {
    addText("Belum ada storyboard untuk project ini.", 11, [75, 85, 99]);
  }

  for (const scene of project.storyboard) {
    ensureSpace(14);
    doc.setDrawColor(229, 231, 235);
    doc.line(margin, y, pageWidth - margin, y);
    y += 7;

    addText(`Scene ${scene.scene}: ${scene.title}`, 14, [17, 24, 39], true, 2);
    addText("Deskripsi", 9, [75, 85, 99], true, 1);
    addText(scene.description, 11, [55, 65, 81], false, 3);
    addText("Visual Prompt", 9, [75, 85, 99], true, 1);
    addText(
      scene.visual_prompt || "Belum ada visual prompt.",
      10,
      [55, 65, 81],
      false,
      4,
    );
  }

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(229, 231, 235);
    doc.line(margin, footerY - 5, pageWidth - margin, footerY - 5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text("Motion Studio", margin, footerY);
    doc.text(`${page} / ${pageCount}`, pageWidth - margin, footerY, {
      align: "right",
    });
  }

  const filename =
    project.title
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase()
      .slice(0, 80) || "storyboard";

  return {
    blob: doc.output("blob"),
    filename: `${filename}-storyboard.pdf`,
  };
}
