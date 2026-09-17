export type ProgressState = "done" | "active" | "next";

export interface Objective {
  label: string;
  state: ProgressState;
}

export interface TranscriptLine {
  speaker: "You" | "Alex";
  text: string;
  t: string;
}

export type InterviewTimelineKind = "start" | "evidence" | "pivot" | "pending";

export interface InterviewTimelineEntry {
  t: string;
  kind: InterviewTimelineKind;
  label: string;
}

import type { InterviewBlueprint } from "./blueprint";

export type InterviewSessionStatus =
  | "DRAFT"
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "EVIDENCE_READY"
  | "UNDER_REVIEW"
  | "COMPLETED"
  | "ARCHIVED";

export interface InterviewSession {
  id: string;
  workspaceId: string;
  roleId: string;
  candidateId: string;
  status: InterviewSessionStatus;
  scheduledAt: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  blueprintSnapshot: InterviewBlueprint;
}
