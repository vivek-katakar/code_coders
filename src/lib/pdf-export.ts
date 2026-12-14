import { jsPDF } from 'jspdf';
import type { ProjectDetail } from '../shared/types.ts';
import { isFieldTbc } from '../shared/scoring.ts';

const BRIEF_SECTIONS: Array<{ key: keyof ProjectDetail['brief']; title: string }> = [
  { key: 'projectOverview', title: '1. Project Overview' },
  { key: 'projectObjectives', title: '2. Project Objectives' },
  { key: 'deliverables', title: '3. Deliverables' },
  { key: 'functionalRequirements', title: '4. Functional Requirements' },
  { key: 'designRequirements', title: '5. Design Requirements' },
  { key: 'technicalRequirements', title: '6. Technical Requirements' },
  { key: 'timeline', title: '7. Timeline & Milestones' },
  { key: 'budget', title: '8. Budget & Commercial Terms' },
  { key: 'responsibilities', title: '9. Content & Client Responsibilities' },
  { key: 'dependencies', title: '10. External Dependencies' },
  { key: 'acceptanceCriteria', title: '11. Acceptance Criteria' },
  { key: 'outstandingQuestions', title: '12. Outstanding Clarification Questions' },
];

export function exportProjectBriefPdf(project: ProjectDetail): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 46;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = margin;
    }
  };

  // Header band
  doc.setFillColor(10, 16, 34);
  doc.rect(0, 0, pageWidth, 108, 'F');

  doc.setTextColor(34, 211, 238);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('BRIEFREADY  |  PROJECT CLARITY & TBC BRIEF', margin, 34);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  const titleLines = doc.splitTextToSize(project.projectName, contentWidth);
  doc.text(titleLines[0] || project.projectName, margin, 60);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  const readinessLabel =
    project.overallStatus === 'ready_for_quotation'
      ? 'Ready for Quotation'
      : project.overallStatus === 'needs_clarification'
        ? 'Needs Clarification'
        : 'High Uncertainty';
  doc.text(
    `Client: ${project.clientName || 'Not Specified'}   |   Channel: ${project.sourceChannel}   |   Clarity Score: ${project.analysis.clarityScore}/100   |   Readiness: ${readinessLabel}`,
    margin,
    84,
  );

  y = 132;

  // Deterministic summary strip
  const confirmed = project.requirements.filter((r) => r.status === 'confirmed').length;
  const ambiguous = project.requirements.filter((r) => r.status === 'ambiguous' && !r.resolved).length;
  const missing = project.requirements.filter((r) => r.status === 'missing' && !r.resolved).length;

  doc.setFillColor(241, 245, 249);
  doc.roundedRect(margin, y, contentWidth, 42, 4, 4, 'F');
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(
    `Risk Level: ${project.analysis.riskLevel.toUpperCase()}    |    Confirmed: ${confirmed}    |    Ambiguous: ${ambiguous}    |    Missing: ${missing}    |    Generated: ${new Date().toLocaleDateString()}`,
    margin + 12,
    y + 25,
  );
  y += 62;

  // Original Request Excerpt
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Original Client Request (Verbatim Baseline)', margin, y);
  y += 14;

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const reqLines = doc.splitTextToSize(`"${project.originalRequest}"`, contentWidth - 16);
  const boxHeight = reqLines.length * 13 + 16;
  ensureSpace(boxHeight + 16);
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, contentWidth, boxHeight, 3, 3, 'FD');
  doc.text(reqLines, margin + 8, y + 15);
  y += boxHeight + 22;

  // 12 TBC Brief Sections
  for (const section of BRIEF_SECTIONS) {
    const rawValue = (project.brief[section.key] || '').trim() || 'TO BE CONFIRMED';
    const isTbc = isFieldTbc(rawValue);
    const bodyLines = doc.splitTextToSize(rawValue, contentWidth - 10);
    const blockHeight = 20 + bodyLines.length * 13 + 12;
    ensureSpace(blockHeight);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(section.title, margin, y);

    if (isTbc) {
      doc.setFontSize(8.5);
      doc.setTextColor(185, 28, 28);
      doc.text('TO BE CONFIRMED', pageWidth - margin, y, { align: 'right' });
    }

    y += 15;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(isTbc ? 153 : 51, isTbc ? 27 : 65, isTbc ? 27 : 85);
    doc.text(bodyLines, margin + 4, y);
    y += bodyLines.length * 13 + 14;

    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y - 6, pageWidth - margin, y - 6);
  }

  // Prioritized Clarification Questions
  const unresolvedQuestions = project.questions.filter((q) => !q.resolved);
  if (unresolvedQuestions.length > 0) {
    ensureSpace(60);
    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('Prioritized Client Clarification Questions', margin, y);
    y += 18;

    const groups: Array<{ priority: 'critical' | 'important' | 'optional'; heading: string }> = [
      { priority: 'critical', heading: 'Critical — Must Clarify Before Quoting' },
      { priority: 'important', heading: 'Important — Must Clarify Before Development' },
      { priority: 'optional', heading: 'Optional — Helpful Context' },
    ];

    for (const group of groups) {
      const items = unresolvedQuestions.filter((q) => q.priority === group.priority);
      if (items.length === 0) continue;
      ensureSpace(32);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(14, 116, 144);
      doc.text(group.heading, margin, y);
      y += 14;

      for (let i = 0; i < items.length; i++) {
        const qLines = doc.splitTextToSize(`${i + 1}. ${items[i].question}`, contentWidth - 12);
        ensureSpace(qLines.length * 13 + 8);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(30, 41, 59);
        doc.text(qLines, margin + 8, y);
        y += qLines.length * 13 + 6;
      }
      y += 6;
    }
  }

  // Footer on every page
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `BriefReady — Don't Assume. Ask. Then Execute.   |   Page ${p} of ${pageCount}`,
      pageWidth / 2,
      pageHeight - 24,
      { align: 'center' },
    );
  }

  const safeSlug = project.projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  doc.save(`briefready-${safeSlug || 'project-brief'}.pdf`);
}
