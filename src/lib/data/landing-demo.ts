import type { RequirementConfidence } from "@/types/project";

export interface TransformationSample {
  id: string;
  label: string;
  sourceChannel: string;
  sender: string;
  rawText: string;
  highlightedSegments: Array<{
    text: string;
    confidence?: RequirementConfidence;
  }>;
  extracted: Array<{
    id: string;
    domain: string;
    title: string;
    detail: string;
    sourceQuote: string;
    actionNote: string;
    confidence: RequirementConfidence;
  }>;
  suggestedFollowUp: string;
}

export const TRANSFORMATION_SAMPLES: TransformationSample[] = [
  {
    id: "fintech-portal",
    label: "Client Email",
    sourceChannel: "Email · Re: Vendor Portal Scope",
    sender: "Elena Vance, Operations Lead",
    rawText:
      "We need a portal where clients upload monthly invoices and approve quotes quickly on mobile. Keep it dark-themed and sleek. Let's support Stripe—or maybe PayPal too? Target launch is sometime next month once legal clears the retention rules.",
    highlightedSegments: [
      {
        text: "We need a portal where clients upload monthly invoices and approve quotes quickly on mobile.",
        confidence: "confirmed",
      },
      { text: " Keep it dark-themed and sleek. ", confidence: "confirmed" },
      {
        text: "Let's support Stripe—or maybe PayPal too?",
        confidence: "unclear",
      },
      {
        text: " Target launch is sometime next month once legal clears the retention rules.",
        confidence: "missing",
      },
    ],
    extracted: [
      {
        id: "REQ-01",
        domain: "Workflow",
        title: "Invoice upload & fast quote sign-off",
        detail: "Responsive mobile web flow in dark UI mode.",
        sourceQuote:
          "\"upload monthly invoices and approve quotes quickly on mobile. Keep it dark-themed\"",
        actionNote: "Confirmed functional baseline — ready for UI & API breakdown.",
        confidence: "confirmed",
      },
      {
        id: "REQ-02",
        domain: "Payments",
        title: "Gateway provider selection",
        detail: "Stripe confirmed as baseline; PayPal parity requires decision.",
        sourceQuote: "\"Let's support Stripe—or maybe PayPal too?\"",
        actionNote: "Hedging phrasing ('maybe') indicates unconfirmed v1 payment scope.",
        confidence: "unclear",
      },
      {
        id: "REQ-03",
        domain: "Governance",
        title: "Audit retention & target cutoff date",
        detail: "Legal retention policy and exact launch date unspecified.",
        sourceQuote: "\"sometime next month once legal clears the retention rules\"",
        actionNote: "Missing legal retention duration and hard delivery milestone.",
        confidence: "missing",
      },
    ],
    suggestedFollowUp:
      "Confirm whether PayPal is required for v1 launch and share legal's invoice retention duration before sprint lock.",
  },
  {
    id: "ai-onboarding",
    label: "Slack Thread",
    sourceChannel: "Slack · #product-intake",
    sender: "Marcus Chen, Founder",
    rawText:
      "For onboarding, teams should invite members via workspace link and connect SSO right away. We probably need audit logs for enterprise accounts, not sure if that's Phase 1. Also need billing tiers wired up, haven't finalized pricing seats yet.",
    highlightedSegments: [
      {
        text: "For onboarding, teams should invite members via workspace link and connect SSO right away.",
        confidence: "confirmed",
      },
      {
        text: " We probably need audit logs for enterprise accounts, not sure if that's Phase 1.",
        confidence: "unclear",
      },
      {
        text: " Also need billing tiers wired up, haven't finalized pricing seats yet.",
        confidence: "missing",
      },
    ],
    extracted: [
      {
        id: "REQ-04",
        domain: "Access",
        title: "Workspace invite links & SAML SSO",
        detail: "Direct workspace invitation and SSO connection at onboarding.",
        sourceQuote:
          "\"invite members via workspace link and connect SSO right away\"",
        actionNote: "Confirmed onboarding path — assign to auth & workspace schema.",
        confidence: "confirmed",
      },
      {
        id: "REQ-05",
        domain: "Security",
        title: "Enterprise audit log phasing",
        detail: "Requirement flagged for Phase 1 vs. Phase 2 scope boundary.",
        sourceQuote: "\"probably need audit logs... not sure if that's Phase 1\"",
        actionNote: "Phase boundary unresolved — lock before sprint estimation.",
        confidence: "unclear",
      },
      {
        id: "REQ-06",
        domain: "Monetization",
        title: "Seat tiers & billing rules",
        detail: "Pricing matrix and seat quota enforcement rules missing.",
        sourceQuote: "\"haven't finalized pricing seats yet\"",
        actionNote: "Blocked on commercial pricing table and plan entitlement limits.",
        confidence: "missing",
      },
    ],
    suggestedFollowUp:
      "Lock whether enterprise audit logs ship in Phase 1 and provide finalized seat pricing rules.",
  },
  {
    id: "analytics-brief",
    label: "Discovery Call",
    sourceChannel: "Transcript · 18:40",
    sender: "Priya Nair, VP Product",
    rawText:
      "Executives want weekly PDF cohort summaries exported automatically every Monday morning. Dashboards should pull from Postgres and maybe Snowflake later. Still waiting on who owns PII masking across EU workspaces.",
    highlightedSegments: [
      {
        text: "Executives want weekly PDF cohort summaries exported automatically every Monday morning.",
        confidence: "confirmed",
      },
      {
        text: " Dashboards should pull from Postgres and maybe Snowflake later.",
        confidence: "unclear",
      },
      {
        text: " Still waiting on who owns PII masking across EU workspaces.",
        confidence: "missing",
      },
    ],
    extracted: [
      {
        id: "REQ-07",
        domain: "Reporting",
        title: "Scheduled Monday PDF cohort exports",
        detail: "Automated weekly summary delivery from PostgreSQL source.",
        sourceQuote:
          "\"weekly PDF cohort summaries exported automatically every Monday morning\"",
        actionNote: "Clear cadence and output format — schedule worker ready.",
        confidence: "confirmed",
      },
      {
        id: "REQ-08",
        domain: "Data",
        title: "Snowflake connector timeline",
        detail: "Deferred phrasing ('maybe later') requires scope sign-off.",
        sourceQuote: "\"pull from Postgres and maybe Snowflake later\"",
        actionNote: "Clarify whether Snowflake adapter is explicitly deferred from v1.",
        confidence: "unclear",
      },
      {
        id: "REQ-09",
        domain: "Compliance",
        title: "EU PII redaction ownership",
        detail: "Data masking rules and compliance owner not yet defined.",
        sourceQuote: "\"waiting on who owns PII masking across EU workspaces\"",
        actionNote: "Blocker for EU deployment — assign compliance policy owner.",
        confidence: "missing",
      },
    ],
    suggestedFollowUp:
      "Confirm if Snowflake is excluded from v1 and assign an owner for EU PII masking requirements.",
  },
  {
    id: "voice-intake",
    label: "Voice Memo",
    sourceChannel: "Audio Transcript · 03:12",
    sender: "David Okafor, Head of Engineering",
    rawText:
      "Internal team needs role-based approvals for vendor contracts with email alerts when signed. Dark mode only for the operator view. We might connect DocuSign or PandaDoc depending on IT security review, and SLA response targets haven't been agreed yet.",
    highlightedSegments: [
      {
        text: "Internal team needs role-based approvals for vendor contracts with email alerts when signed. Dark mode only for the operator view.",
        confidence: "confirmed",
      },
      {
        text: " We might connect DocuSign or PandaDoc depending on IT security review,",
        confidence: "unclear",
      },
      {
        text: " and SLA response targets haven't been agreed yet.",
        confidence: "missing",
      },
    ],
    extracted: [
      {
        id: "REQ-10",
        domain: "Approvals",
        title: "Role-gated contract sign-off & alerts",
        detail: "Operator dashboard in dark theme with email signature hooks.",
        sourceQuote:
          "\"role-based approvals for vendor contracts with email alerts when signed\"",
        actionNote: "Confirmed core workflow and notification trigger.",
        confidence: "confirmed",
      },
      {
        id: "REQ-11",
        domain: "Integrations",
        title: "E-signature provider (DocuSign vs PandaDoc)",
        detail: "Awaiting IT security sign-off to select webhook integration.",
        sourceQuote: "\"might connect DocuSign or PandaDoc depending on IT security\"",
        actionNote: "Choose single vendor before writing OAuth & webhook handlers.",
        confidence: "unclear",
      },
      {
        id: "REQ-12",
        domain: "Reliability",
        title: "Operational SLA & escalation targets",
        detail: "Alert thresholds and turnaround SLAs not yet defined.",
        sourceQuote: "\"SLA response targets haven't been agreed yet\"",
        actionNote: "Missing numeric SLA targets required for monitoring rules.",
        confidence: "missing",
      },
    ],
    suggestedFollowUp:
      "Request IT security's approved e-signature vendor and confirm target SLA escalation thresholds.",
  },
];
