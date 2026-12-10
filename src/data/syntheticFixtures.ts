import { scopeSnapshot } from '../utils/projectTransitions';
import { EvidenceReference, Project } from '../types/briefready';

function buildEvidence(
  id: string,
  sourceMessageId: string,
  originalText: string,
  quote: string,
  confidenceLabel: EvidenceReference['confidenceLabel'] = 'exact_quote'
): EvidenceReference {
  const startOffset = originalText.indexOf(quote);
  if (startOffset === -1) {
    return {
      id,
      sourceMessageId,
      quote,
      startOffset: 0,
      endOffset: 0,
      confidenceLabel: 'inferred_gap',
    };
  }
  return {
    id,
    sourceMessageId,
    quote,
    startOffset,
    endOffset: startOffset + quote.length,
    confidenceLabel,
  };
}

export interface SyntheticScenarioMeta {
  key: 'bakery' | 'ecommerce' | 'mobile';
  title: string;
  subtitle: string;
  clientName: string;
  domainTag: string;
  highlights: string[];
  createProject: () => Project;
}

const BAKERY_ORIGINAL_MESSAGE = `Hi team,

We need a clean website for our neighborhood bakery, Crumb & Hearth, before the holiday rush starts next month.

Customers must be able to browse our daily sourdough, pastries, and seasonal menu with clear prices and dietary tags like vegan or gluten-free. They should also be able to place pre-orders for weekend pickup and pay online by card.

Keep it really simple like a standard brochure site—nothing bloated, and our budget is tight around ₹85,000. That said, my partner really wants a live custom 3D cake builder where buyers pick sponge flavors, frosting colors, and watch the price update, plus live courier GPS tracking on delivery days.

We also need an admin dashboard where our two bakers can mark items sold out from their phones in the morning. Hosting should be fast and reliable, and launch needs to look super modern. Let us know when you can start!

Best,
Elena — Crumb & Hearth`;

const ECOMMERCE_ORIGINAL_MESSAGE = `Hello,

We are launching NookCraft Collective, an online marketplace for 25 independent ceramic and woodworking studios.

Every studio needs its own seller portal to upload product photos, manage stock counts, and print packing slips. Shoppers should check out in a single unified cart even when buying from three different makers at once, with automatic payout splits sent directly to each studio.

Performance needs to match Amazon-level speed globally, and search should feel effortless with smart filters. We want launch in 6 weeks with a capped Phase 1 budget of $12,000.

Also, let's make sure the site stays single-currency USD only for now—Wait, actually two of our studios are in Toronto and London so buyers should pay in CAD and GBP too with automated regional tax filing.

Thanks,
Marcus Vance`;

const MOBILE_ORIGINAL_MESSAGE = `Hey,

We're building PulseLoop, a neighborhood walking and habit accountability mobile app for iOS and Android.

Users should log daily 15-minute walks, earn streak badges, and join local block challenges with neighbors. Everything must work completely offline in subway tunnels and parks, while also showing a real-time live neighborhood leaderboard that updates instantly when anyone finishes a walk.

Onboarding needs to be quick with phone OTP or Apple Sign-In. We haven't locked down push notification rules or health kit permissions yet, and we want something clean and calm visually.

Budget is flexible around $18k–$22k for an initial pilot in 8 weeks, though we'd prefer not to maintain two separate codebases unless necessary.

Cheers,
Priya Nair`;

export const SYNTHETIC_SCENARIOS: SyntheticScenarioMeta[] = [
  {
    key: 'bakery',
    title: 'Crumb & Hearth Artisan Bakery',
    subtitle: 'Local bakery website with pre-order checkout, baker inventory toggles, and hidden 3D cake-builder conflict.',
    clientName: 'Elena Rostova · Crumb & Hearth',
    domainTag: 'Local Retail & Food',
    highlights: [
      '4 confirmed core requirements with exact quote offsets',
      '2 critical contradictions (₹85k brochure budget vs 3D cake builder & GPS tracking)',
      '3 missing operational specs (allergen disclaimers, pickup slots, tax/GST invoicing)',
    ],
    createProject: (): Project => {
      const projectId = 'proj_bakery_demo';
      const msgId = 'msg_bakery_1';
      const project: Project = {
        id: projectId,
        name: 'Crumb & Hearth Bakery Web & Pre-Order',
        clientName: 'Elena Rostova · Crumb & Hearth',
        domainTag: 'Local Retail & Food',
        createdAt: '2026-12-01T10:15:00Z',
        isSyntheticFixture: true,
        fixtureScenarioKey: 'bakery',
        sourceMessages: [
          {
            id: msgId,
            projectId,
            senderLabel: 'Elena — Crumb & Hearth',
            channel: 'email',
            receivedAt: '2026-12-01 09:42',
            originalText: BAKERY_ORIGINAL_MESSAGE,
            isPrimary: true,
            isSyntheticFixture: true,
          },
        ],
        requirements: [
          {
            id: 'req_bak_1',
            projectId,
            code: 'REQ-01',
            title: 'Menu catalog with pricing and dietary tags',
            description:
              'Public storefront listing daily sourdough, pastries, and seasonal menu items with prices and dietary tags (vegan, gluten-free).',
            category: 'Storefront',
            status: 'confirmed',
            provenance: 'source_backed',
            evidenceRefs: [
              buildEvidence(
                'ev_bak_1',
                msgId,
                BAKERY_ORIGINAL_MESSAGE,
                'browse our daily sourdough, pastries, and seasonal menu with clear prices and dietary tags like vegan or gluten-free.'
              ),
            ],
            updatedAt: '2026-12-01T10:15:00Z',
          },
          {
            id: 'req_bak_2',
            projectId,
            code: 'REQ-02',
            title: 'Weekend pickup pre-orders with online card payment',
            description:
              'Customers can place pre-orders for weekend pickup and complete payment online using credit/debit cards.',
            category: 'Checkout & Payments',
            status: 'confirmed',
            provenance: 'source_backed',
            evidenceRefs: [
              buildEvidence(
                'ev_bak_2',
                msgId,
                BAKERY_ORIGINAL_MESSAGE,
                'place pre-orders for weekend pickup and pay online by card.'
              ),
            ],
            updatedAt: '2026-12-01T10:15:00Z',
          },
          {
            id: 'req_bak_3',
            projectId,
            code: 'REQ-03',
            title: 'Mobile-friendly sold-out toggles for bakers',
            description:
              'Admin dashboard allowing two bakers to mark menu items as sold out from their phones in the morning.',
            category: 'Operations Admin',
            status: 'confirmed',
            provenance: 'source_backed',
            evidenceRefs: [
              buildEvidence(
                'ev_bak_3',
                msgId,
                BAKERY_ORIGINAL_MESSAGE,
                'an admin dashboard where our two bakers can mark items sold out from their phones in the morning.'
              ),
            ],
            updatedAt: '2026-12-01T10:15:00Z',
          },
          {
            id: 'req_bak_4',
            projectId,
            code: 'REQ-04',
            title: 'Simple brochure-style footprint & ₹85,000 budget cap',
            description: 'Client explicitly anchors project complexity to a lean brochure site within a tight ₹85,000 budget.',
            category: 'Budget & Architecture',
            status: 'confirmed',
            provenance: 'source_backed',
            evidenceRefs: [
              buildEvidence(
                'ev_bak_4',
                msgId,
                BAKERY_ORIGINAL_MESSAGE,
                'Keep it really simple like a standard brochure site—nothing bloated, and our budget is tight around ₹85,000.'
              ),
            ],
            updatedAt: '2026-12-01T10:15:00Z',
          },
          {
            id: 'req_bak_5',
            projectId,
            code: 'REQ-05',
            title: 'Interactive custom 3D cake builder & GPS delivery tracking',
            description:
              'Partner requested live 3D cake customization with dynamic pricing plus real-time courier GPS tracking on delivery days.',
            category: 'Custom Features',
            status: 'unclear',
            provenance: 'source_backed',
            uncertaintyReason:
              'Directly contradicts the ₹85,000 lean brochure site constraint and introduces undefined 3D asset & courier fleet integrations.',
            evidenceRefs: [
              buildEvidence(
                'ev_bak_5',
                msgId,
                BAKERY_ORIGINAL_MESSAGE,
                'live custom 3D cake builder where buyers pick sponge flavors, frosting colors, and watch the price update, plus live courier GPS tracking on delivery days.'
              ),
            ],
            updatedAt: '2026-12-01T10:15:00Z',
          },
          {
            id: 'req_bak_6',
            projectId,
            code: 'REQ-06',
            title: 'Hosting performance & launch timeline ("next month")',
            description: 'Hosting must be "fast and reliable" and launch is targeted vaguely "before the holiday rush starts next month".',
            category: 'Infrastructure & Timeline',
            status: 'unclear',
            provenance: 'source_backed',
            uncertaintyReason: 'No exact launch date, traffic SLA, or domain/hosting ownership specified.',
            evidenceRefs: [
              buildEvidence(
                'ev_bak_6',
                msgId,
                BAKERY_ORIGINAL_MESSAGE,
                'Hosting should be fast and reliable, and launch needs to look super modern.'
              ),
            ],
            updatedAt: '2026-12-01T10:15:00Z',
          },
          {
            id: 'req_bak_7',
            projectId,
            code: 'REQ-07',
            title: 'Pickup time-slot capacity & cutoff rules',
            description: 'Missing rules for pickup windows, daily order caps, and advance cutoff hours before weekend pickup.',
            category: 'Fulfillment Rules',
            status: 'missing',
            provenance: 'synthetic_gap',
            uncertaintyReason: 'Client requested weekend pre-orders without specifying pickup windows, lead-time cutoffs, or cancellation policy.',
            evidenceRefs: [],
            updatedAt: '2026-12-01T10:15:00Z',
          },
          {
            id: 'req_bak_8',
            projectId,
            code: 'REQ-08',
            title: 'Payment gateway account & GST receipt compliance',
            description: 'Missing choice of payment processor (Razorpay/Stripe) and tax/invoice formatting requirements.',
            category: 'Checkout & Payments',
            status: 'missing',
            provenance: 'synthetic_gap',
            uncertaintyReason: 'Online card payments mentioned without specifying gateway provider, merchant KYC readiness, or GST breakdown.',
            evidenceRefs: [],
            updatedAt: '2026-12-01T10:15:00Z',
          },
        ],
        clarificationQuestions: [
          {
            id: 'cq_bak_1',
            projectId,
            code: 'Q-01',
            question:
              'Given the ₹85,000 budget and next-month launch goal, should the 3D cake builder and live GPS delivery tracking be deferred to Phase 2 in favor of a structured custom-cake inquiry form?',
            priority: 'critical',
            category: 'Scope & Budget Alignment',
            impactExplanation:
              'Blocks architecture estimation. Real-time 3D rendering and courier GPS tracking typically exceed 3x the stated ₹85,000 budget and cannot ship cleanly in under 4 weeks.',
            linkedRequirementIds: ['req_bak_4', 'req_bak_5'],
            status: 'open',
            suggestedReplyExample:
              'Yes, let us defer the 3D cake builder and live GPS tracking to Phase 2. For Phase 1, keep the ₹85,000 budget and use a simple custom-cake order request form with flavor/size dropdowns.',
          },
          {
            id: 'cq_bak_2',
            projectId,
            code: 'Q-02',
            question:
              'What is the exact cutoff time for weekend pickup pre-orders, and do you need hourly pickup slots with a maximum order cap per slot?',
            priority: 'high',
            category: 'Fulfillment Logic',
            impactExplanation:
              'Determines checkout validation logic and prevents bakers from getting overwhelmed during Saturday morning rush.',
            linkedRequirementIds: ['req_bak_2', 'req_bak_7'],
            status: 'open',
            suggestedReplyExample:
              'Pre-orders must close Thursday at 6:00 PM for Saturday/Sunday pickup. Customers should select 1-hour windows between 8 AM and 2 PM, capped at 25 orders per hour.',
          },
          {
            id: 'cq_bak_3',
            projectId,
            code: 'Q-03',
            question:
              'Which card payment provider do you already have an account with (e.g., Razorpay or Stripe), and should invoices include 5% GST breakdown?',
            priority: 'high',
            category: 'Payments & Tax',
            impactExplanation:
              'Merchant account verification takes 3–7 business days and affects checkout SDK integration.',
            linkedRequirementIds: ['req_bak_2', 'req_bak_8'],
            status: 'open',
            suggestedReplyExample:
              'We already have an active Razorpay merchant account. Yes, please show 5% GST separately on email receipts.',
          },
          {
            id: 'cq_bak_4',
            projectId,
            code: 'Q-04',
            question:
              'What exact calendar date does your holiday rush begin, and do you already own the domain name and brand photography?',
            priority: 'medium',
            category: 'Timeline & Assets',
            impactExplanation:
              'Establishes hard launch freeze date and confirms whether copy/photography creation is in scope.',
            linkedRequirementIds: ['req_bak_6'],
            status: 'open',
            suggestedReplyExample:
              'We need to launch by December 20. We own crumbandhearth.in and will share 25 studio photos on Monday.',
          },
          {
            id: 'cq_bak_5',
            projectId,
            code: 'Q-05',
            question:
              'Do dietary tags (vegan, gluten-free) require a kitchen cross-contamination disclaimer banner in the footer or checkout?',
            priority: 'low',
            category: 'Compliance & Copy',
            impactExplanation:
              'Reduces food-allergy liability risk on dietary filter views.',
            linkedRequirementIds: ['req_bak_1'],
            status: 'open',
            suggestedReplyExample:
              'Yes, please include our standard notice stating all items are baked in a kitchen that handles wheat, nuts, and dairy.',
          },
        ],
        clarificationReplies: [],
        proposedChanges: [],
        approvedBaseline: {
          id: 'base_bak_1',
          projectId,
          version: 'v1.0-draft',
          lockedAt: '2026-12-01T11:00:00Z',
          approvedBy: 'Lead Producer (Initial Triage)',
          approvedRequirementIds: ['req_bak_1', 'req_bak_2', 'req_bak_3', 'req_bak_4'],
          baselineBudget: '₹85,000',
          baselineTimeline: '3–4 weeks (Before holiday rush)',
          summary:
            'Core menu catalog, weekend pre-order checkout, and mobile sold-out toggles for 2 bakers.',
        },
        conflicts: [
          {
            id: 'conf_bak_1',
            projectId,
            code: 'CNF-01',
            title: 'Brochure-site ₹85,000 budget vs 3D cake builder & live GPS tracking',
            severity: 'high',
            explanation:
              'REQ-04 caps budget at ₹85,000 for a simple brochure site, while REQ-05 asks for a real-time 3D WebGL cake configurator and live courier GPS tracking.',
            requirementAId: 'req_bak_4',
            requirementBId: 'req_bak_5',
            evidenceA: buildEvidence(
              'ev_conf_bak_a',
              msgId,
              BAKERY_ORIGINAL_MESSAGE,
              'Keep it really simple like a standard brochure site—nothing bloated, and our budget is tight around ₹85,000.'
            ),
            evidenceB: buildEvidence(
              'ev_conf_bak_b',
              msgId,
              BAKERY_ORIGINAL_MESSAGE,
              'live custom 3D cake builder where buyers pick sponge flavors, frosting colors, and watch the price update, plus live courier GPS tracking on delivery days.'
            ),
            status: 'open',
          },
        ],
        scopeChanges: [
          {
            id: 'sc_bak_1',
            projectId,
            code: 'SCP-01',
            title: 'Partner add-on: Interactive 3D Cake Builder',
            description:
              'Real-time 3D sponge/frosting visualizer with dynamic pricing formula not included in lean ₹85k baseline.',
            sourceQuote: 'live custom 3D cake builder where buyers pick sponge flavors, frosting colors, and watch the price update',
            detectedAt: '2026-12-01T11:15:00Z',
            impactEstimate: '+4 weeks · +₹1,40,000 est.',
            riskLevel: 'high',
            decision: 'pending',
          },
          {
            id: 'sc_bak_2',
            projectId,
            code: 'SCP-02',
            title: 'Partner add-on: Live Courier GPS Tracking',
            description:
              'Driver mobile location telemetry and customer live map view on delivery days.',
            sourceQuote: 'live courier GPS tracking on delivery days',
            detectedAt: '2026-12-01T11:16:00Z',
            impactEstimate: '+2.5 weeks · +₹75,000 est.',
            riskLevel: 'high',
            decision: 'pending',
          },
        ],
        acceptanceCriteria: [
          {
            id: 'ac_bak_1',
            projectId,
            code: 'AC-01',
            requirementId: 'req_bak_1',
            requirementCode: 'REQ-01',
            given: 'A customer visits the public menu page on desktop or mobile',
            when: 'They filter by "Vegan" or "Gluten-Free"',
            then: 'Only matching menu items display with unit price in ₹ and active availability status',
            verificationMethod: 'Manual QA filter check across 10 sample items',
            provenance: 'source_backed',
            approved: true,
          },
          {
            id: 'ac_bak_2',
            projectId,
            code: 'AC-02',
            requirementId: 'req_bak_3',
            requirementCode: 'REQ-03',
            given: 'An authenticated baker opens the admin view on a 375px mobile screen',
            when: 'They toggle an item to "Sold Out"',
            then: 'The public menu reflects "Sold Out" and disables pre-order add-to-cart within 5 seconds',
            verificationMethod: 'Cross-device browser sync test',
            provenance: 'source_backed',
            approved: true,
          },
          {
            id: 'ac_bak_3',
            projectId,
            code: 'AC-03',
            requirementId: 'req_bak_2',
            requirementCode: 'REQ-02',
            given: 'A customer selects weekend pickup items and submits card payment',
            when: 'Payment succeeds via the configured gateway',
            then: 'An order confirmation number and itemized pickup receipt are shown and emailed',
            verificationMethod: 'Sandbox card payment end-to-end test (Synthetic Suggestion)',
            provenance: 'synthetic_suggestion',
            approved: false,
          },
        ],
        finalBrief: {
          overview:
            'Design and build a fast, mobile-first bakery storefront for Crumb & Hearth featuring daily menu browsing with dietary filters, weekend pickup pre-orders with online card checkout, and a lightweight mobile admin toggle for two bakers.',
          overviewProvenance: 'source_backed',
          objectives: [
            {
              id: 'obj_b1',
              text: 'Enable neighborhood customers to browse daily sourdough, pastries, and seasonal pricing with vegan/gluten-free tags.',
              provenance: 'source_backed',
              sourceEvidenceCode: 'REQ-01',
            },
            {
              id: 'obj_b2',
              text: 'Capture weekend pickup pre-orders with online card payment before the holiday rush.',
              provenance: 'source_backed',
              sourceEvidenceCode: 'REQ-02',
            },
            {
              id: 'obj_b3',
              text: 'Allow two bakers to mark morning items sold out directly from their phones in under 10 seconds.',
              provenance: 'source_backed',
              sourceEvidenceCode: 'REQ-03',
            },
          ],
          deliverables: [
            {
              id: 'del_b1',
              text: 'Responsive public menu storefront with dietary filtering',
              provenance: 'source_backed',
              sourceEvidenceCode: 'REQ-01',
            },
            {
              id: 'del_b2',
              text: 'Weekend pre-order cart and card payment checkout flow',
              provenance: 'source_backed',
              sourceEvidenceCode: 'REQ-02',
            },
            {
              id: 'del_b3',
              text: 'Mobile baker stock-status admin panel (2 staff accounts)',
              provenance: 'source_backed',
              sourceEvidenceCode: 'REQ-03',
            },
            {
              id: 'del_b4',
              text: 'Deployment to managed SSL web hosting with automated daily backups',
              provenance: 'synthetic_suggestion',
            },
          ],
          inScope: [
            { id: 'in_b1', text: 'Menu catalog with prices and dietary tags', provenance: 'source_backed' },
            { id: 'in_b2', text: 'Weekend pickup pre-order checkout', provenance: 'source_backed' },
            { id: 'in_b3', text: 'Baker mobile sold-out management view', provenance: 'source_backed' },
          ],
          outOfScope: [
            {
              id: 'out_b1',
              text: 'Custom 3D WebGL cake configurator (recommended Phase 2 pending Q-01)',
              provenance: 'synthetic_suggestion',
            },
            {
              id: 'out_b2',
              text: 'Live courier GPS delivery tracking app (recommended Phase 2 pending Q-01)',
              provenance: 'synthetic_suggestion',
            },
          ],
          timeline: 'Target launch before holiday rush next month (exact go-live date pending Q-04)',
          timelineProvenance: 'source_backed',
          budget: '₹85,000 target cap for Phase 1 core storefront',
          budgetProvenance: 'source_backed',
          dependencies: [
            {
              id: 'dep_b1',
              text: 'Client provides finalized menu items, pricing, and product photography',
              provenance: 'synthetic_suggestion',
            },
            {
              id: 'dep_b2',
              text: 'Merchant payment gateway KYC approval prior to checkout integration',
              provenance: 'synthetic_suggestion',
            },
          ],
        },
        activityLog: [
          {
            id: 'act_b1',
            projectId,
            timestamp: '2026-12-01 11:16',
            actor: 'Scope Creep Detector',
            summary: 'Flagged 2 partner add-ons (3D cake builder, live GPS tracking) outside ₹85k baseline.',
            targetPage: 'risk-monitor',
            kind: 'scope',
          },
          {
            id: 'act_b2',
            projectId,
            timestamp: '2026-12-01 10:18',
            actor: 'Conflict Engine',
            summary: 'Detected CNF-01 between lean brochure ₹85k constraint and 3D/GPS features.',
            targetPage: 'risk-monitor',
            kind: 'conflict',
          },
          {
            id: 'act_b3',
            projectId,
            timestamp: '2026-12-01 10:15',
            actor: 'Synthetic Fixture Loader',
            summary: 'Parsed 8 requirements (4 confirmed, 2 unclear, 2 missing) and 5 clarification questions.',
            targetPage: 'workspace',
            kind: 'analysis',
          },
        ],
      };
      const baseline = project.approvedBaseline;
      if (baseline) baseline.approvedRequirements = project.requirements.filter(r => baseline.approvedRequirementIds.includes(r.id)).map(scopeSnapshot);
      return project;
    },
  },
  {
    key: 'ecommerce',
    title: 'NookCraft Boutique Marketplace',
    subtitle: '25-studio ceramic & woodworking marketplace with split payouts, multi-currency reversal, and performance ambiguity.',
    clientName: 'Marcus Vance · NookCraft Collective',
    domainTag: 'Multi-Vendor E-Commerce',
    highlights: [
      'Self-contradictory currency spec (single-currency USD vs CAD + GBP + automated tax filing)',
      'Unrealistic $12k / 6-week budget vs 25-vendor split payout architecture',
      'Vague non-functional claim ("Amazon-level speed globally")',
    ],
    createProject: (): Project => {
      const projectId = 'proj_ecommerce_demo';
      const msgId = 'msg_ecom_1';
      const project: Project = {
        id: projectId,
        name: 'NookCraft Multi-Vendor Marketplace',
        clientName: 'Marcus Vance · NookCraft Collective',
        domainTag: 'Multi-Vendor E-Commerce',
        createdAt: '2026-12-02T14:20:00Z',
        isSyntheticFixture: true,
        fixtureScenarioKey: 'ecommerce',
        sourceMessages: [
          {
            id: msgId,
            projectId,
            senderLabel: 'Marcus Vance',
            channel: 'email',
            receivedAt: '2026-12-02 14:10',
            originalText: ECOMMERCE_ORIGINAL_MESSAGE,
            isPrimary: true,
            isSyntheticFixture: true,
          },
        ],
        requirements: [
          {
            id: 'req_ec_1',
            projectId,
            code: 'REQ-01',
            title: 'Seller portal for 25 studios (photos, stock, packing slips)',
            description:
              'Dedicated portal for 25 independent ceramic and woodworking studios to upload product photos, manage stock counts, and print packing slips.',
            category: 'Vendor Portal',
            status: 'confirmed',
            provenance: 'source_backed',
            evidenceRefs: [
              buildEvidence(
                'ev_ec_1',
                msgId,
                ECOMMERCE_ORIGINAL_MESSAGE,
                'Every studio needs its own seller portal to upload product photos, manage stock counts, and print packing slips.'
              ),
            ],
            updatedAt: '2026-12-02T14:20:00Z',
          },
          {
            id: 'req_ec_2',
            projectId,
            code: 'REQ-02',
            title: 'Unified multi-maker cart with automatic split payouts',
            description:
              'Shoppers check out in a single cart across multiple makers, triggering automated payout splits directly to each studio.',
            category: 'Marketplace Payments',
            status: 'confirmed',
            provenance: 'source_backed',
            evidenceRefs: [
              buildEvidence(
                'ev_ec_2',
                msgId,
                ECOMMERCE_ORIGINAL_MESSAGE,
                'check out in a single unified cart even when buying from three different makers at once, with automatic payout splits sent directly to each studio.'
              ),
            ],
            updatedAt: '2026-12-02T14:20:00Z',
          },
          {
            id: 'req_ec_3',
            projectId,
            code: 'REQ-03',
            title: '6-week launch timeline & $12,000 Phase 1 cap',
            description: 'Hard delivery target of 6 weeks with a capped Phase 1 budget of $12,000.',
            category: 'Budget & Timeline',
            status: 'confirmed',
            provenance: 'source_backed',
            evidenceRefs: [
              buildEvidence(
                'ev_ec_3',
                msgId,
                ECOMMERCE_ORIGINAL_MESSAGE,
                'launch in 6 weeks with a capped Phase 1 budget of $12,000.'
              ),
            ],
            updatedAt: '2026-12-02T14:20:00Z',
          },
          {
            id: 'req_ec_4',
            projectId,
            code: 'REQ-04',
            title: 'Single-currency USD checkout constraint',
            description: 'Initial sentence explicitly limits Phase 1 currency to USD only.',
            category: 'Localization & Tax',
            status: 'unclear',
            provenance: 'source_backed',
            uncertaintyReason: 'Contradicted in the very next clause requesting CAD, GBP, and automated regional tax filing.',
            evidenceRefs: [
              buildEvidence(
                'ev_ec_4',
                msgId,
                ECOMMERCE_ORIGINAL_MESSAGE,
                'make sure the site stays single-currency USD only for now'
              ),
            ],
            updatedAt: '2026-12-02T14:20:00Z',
          },
          {
            id: 'req_ec_5',
            projectId,
            code: 'REQ-05',
            title: 'Multi-currency CAD/GBP & automated regional tax filing',
            description: 'Support buyers paying in CAD and GBP for Toronto and London studios with automated tax filing.',
            category: 'Localization & Tax',
            status: 'unclear',
            provenance: 'source_backed',
            uncertaintyReason: 'Conflicts with USD-only instruction and omits cross-border Stripe Connect / tax engine licensing.',
            evidenceRefs: [
              buildEvidence(
                'ev_ec_5',
                msgId,
                ECOMMERCE_ORIGINAL_MESSAGE,
                'buyers should pay in CAD and GBP too with automated regional tax filing.'
              ),
            ],
            updatedAt: '2026-12-02T14:20:00Z',
          },
          {
            id: 'req_ec_6',
            projectId,
            code: 'REQ-06',
            title: '"Amazon-level speed globally" & smart filter search',
            description: 'Unbounded non-functional performance claim and undefined "smart filters".',
            category: 'Performance & Search',
            status: 'unclear',
            provenance: 'source_backed',
            uncertaintyReason: 'No measurable latency target (e.g., LCP < 1.8s), target regions, or filter attributes defined.',
            evidenceRefs: [
              buildEvidence(
                'ev_ec_6',
                msgId,
                ECOMMERCE_ORIGINAL_MESSAGE,
                'Performance needs to match Amazon-level speed globally, and search should feel effortless with smart filters.'
              ),
            ],
            updatedAt: '2026-12-02T14:20:00Z',
          },
          {
            id: 'req_ec_7',
            projectId,
            code: 'REQ-07',
            title: 'Platform commission rate & refund/dispute workflow',
            description: 'Missing marketplace fee percentage, payout hold period, and partial refund/return policy across multiple vendors.',
            category: 'Marketplace Operations',
            status: 'missing',
            provenance: 'synthetic_gap',
            uncertaintyReason: 'Multi-vendor split payouts cannot be configured without commission rules and return liability.',
            evidenceRefs: [],
            updatedAt: '2026-12-02T14:20:00Z',
          },
          {
            id: 'req_ec_8',
            projectId,
            code: 'REQ-08',
            title: 'Shipping rate calculation across 25 studios',
            description: 'Missing shipping model (flat rate per studio, carrier live rates, or fragile ceramic insurance).',
            category: 'Fulfillment & Shipping',
            status: 'missing',
            provenance: 'synthetic_gap',
            uncertaintyReason: 'Unified cart from 3 makers requires clear rule for combined vs per-vendor shipping fees.',
            evidenceRefs: [],
            updatedAt: '2026-12-02T14:20:00Z',
          },
        ],
        clarificationQuestions: [
          {
            id: 'cq_ec_1',
            projectId,
            code: 'Q-01',
            question:
              'Your email mentions staying USD-only and then requests CAD, GBP, and automated regional tax filing. Should Phase 1 launch in USD-only to protect the 6-week / $12,000 cap, or add multi-currency with adjusted timeline/budget?',
            priority: 'critical',
            category: 'Currency & Compliance',
            impactExplanation:
              'Cross-border payouts (US/CA/UK) and automated VAT/GST filing add legal, Stripe Connect Express, and tax-API complexity that breaks a 6-week $12k sprint.',
            linkedRequirementIds: ['req_ec_4', 'req_ec_5', 'req_ec_3'],
            status: 'open',
            suggestedReplyExample:
              'Let us lock Phase 1 to USD-only checkout to stay inside 6 weeks and $12,000. Toronto and London studios can receive USD payouts converted by Stripe.',
          },
          {
            id: 'cq_ec_2',
            projectId,
            code: 'Q-02',
            question:
              'What marketplace commission percentage does NookCraft take per order, and how many days after delivery should studio payouts be released?',
            priority: 'critical',
            category: 'Payout Rules',
            impactExplanation:
              'Required before configuring Stripe Connect destination charges or transfer schedules.',
            linkedRequirementIds: ['req_ec_2', 'req_ec_7'],
            status: 'open',
            suggestedReplyExample:
              'NookCraft takes a 12% commission; Stripe fees come from our share, and payouts release 7 days after shipment tracking shows delivered.',
          },
          {
            id: 'cq_ec_3',
            projectId,
            code: 'Q-03',
            question:
              'When a buyer purchases ceramics from three studios in one cart, how should shipping be calculated—per-studio flat rate or live carrier API?',
            priority: 'high',
            category: 'Shipping Logic',
            impactExplanation:
              'Impacts checkout UX, package weight metadata per SKU, and third-party shipping API costs.',
            linkedRequirementIds: ['req_ec_2', 'req_ec_8'],
            status: 'open',
            suggestedReplyExample:
              'Use a per-studio flat rate configured by each maker (e.g., $12 standard, free over $150 per studio) for Phase 1.',
          },
          {
            id: 'cq_ec_4',
            projectId,
            code: 'Q-04',
            question:
              'Which specific attributes should power "smart filters" (e.g., material, price range, maker location, dishwasher-safe)?',
            priority: 'medium',
            category: 'Catalog Search',
            impactExplanation:
              'Defines the product schema and seller upload form fields.',
            linkedRequirementIds: ['req_ec_6'],
            status: 'open',
            suggestedReplyExample:
              'Filter by category (Ceramics/Woodwork), price band, studio state/city, and ready-to-ship vs made-to-order.',
          },
        ],
        clarificationReplies: [],
        proposedChanges: [],
        approvedBaseline: {
          id: 'base_ec_1',
          projectId,
          version: 'v1.0-draft',
          lockedAt: '2026-12-02T14:45:00Z',
          approvedBy: 'Technical Architect',
          approvedRequirementIds: ['req_ec_1', 'req_ec_2', 'req_ec_3'],
          baselineBudget: '$12,000',
          baselineTimeline: '6 weeks',
          summary: 'USD-only multi-vendor storefront with seller portal and split payouts.',
        },
        conflicts: [
          {
            id: 'conf_ec_1',
            projectId,
            code: 'CNF-01',
            title: 'Single-currency USD rule vs CAD/GBP + automated tax filing',
            severity: 'high',
            explanation:
              'Client explicitly wrote "single-currency USD only for now" and immediately reversed to request CAD, GBP, and automated regional tax filing.',
            requirementAId: 'req_ec_4',
            requirementBId: 'req_ec_5',
            evidenceA: buildEvidence(
              'ev_conf_ec_a',
              msgId,
              ECOMMERCE_ORIGINAL_MESSAGE,
              'make sure the site stays single-currency USD only for now'
            ),
            evidenceB: buildEvidence(
              'ev_conf_ec_b',
              msgId,
              ECOMMERCE_ORIGINAL_MESSAGE,
              'buyers should pay in CAD and GBP too with automated regional tax filing.'
            ),
            status: 'open',
          },
        ],
        scopeChanges: [
          {
            id: 'sc_ec_1',
            projectId,
            code: 'SCP-01',
            title: 'Late mid-email addition: Automated multi-country tax filing',
            description:
              'Added automated UK VAT and Canadian GST/HST filing outside the USD-only baseline.',
            sourceQuote: 'pay in CAD and GBP too with automated regional tax filing.',
            detectedAt: '2026-12-02T14:50:00Z',
            impactEstimate: '+3 weeks · +$5,500 + TaxJar/Avalara fees',
            riskLevel: 'high',
            decision: 'pending',
          },
        ],
        acceptanceCriteria: [
          {
            id: 'ac_ec_1',
            projectId,
            code: 'AC-01',
            requirementId: 'req_ec_1',
            requirementCode: 'REQ-01',
            given: 'An onboarded studio signs into the seller portal',
            when: 'They upload up to 5 product images and set inventory quantity to 4',
            then: 'The storefront reflects 4 units available and generates a printable PDF packing slip on order',
            verificationMethod: 'Vendor portal integration test',
            provenance: 'source_backed',
            approved: true,
          },
          {
            id: 'ac_ec_2',
            projectId,
            code: 'AC-02',
            requirementId: 'req_ec_2',
            requirementCode: 'REQ-02',
            given: 'A shopper has items from 3 distinct studios in one cart',
            when: 'Checkout completes successfully',
            then: 'One buyer charge is processed and 3 separate studio payout transfers are scheduled minus commission',
            verificationMethod: 'Stripe Connect test-mode split transfer audit (Synthetic Suggestion)',
            provenance: 'synthetic_suggestion',
            approved: false,
          },
        ],
        finalBrief: {
          overview:
            'Build NookCraft Collective, a curated multi-vendor marketplace connecting 25 ceramic and woodworking studios with shoppers through a unified cart, split payouts, and a self-serve vendor fulfillment portal.',
          overviewProvenance: 'source_backed',
          objectives: [
            {
              id: 'obj_e1',
              text: 'Provide 25 studios with a seller portal for catalog, inventory, and packing slips.',
              provenance: 'source_backed',
              sourceEvidenceCode: 'REQ-01',
            },
            {
              id: 'obj_e2',
              text: 'Support single-cart checkout across multiple makers with automated payout splitting.',
              provenance: 'source_backed',
              sourceEvidenceCode: 'REQ-02',
            },
          ],
          deliverables: [
            { id: 'del_e1', text: 'Marketplace storefront with facet search', provenance: 'source_backed' },
            { id: 'del_e2', text: 'Vendor portal (media upload, stock count, packing slips)', provenance: 'source_backed' },
            { id: 'del_e3', text: 'Unified checkout with Stripe Connect split transfers', provenance: 'synthetic_suggestion' },
          ],
          inScope: [
            { id: 'in_e1', text: '25 studio vendor accounts & product management', provenance: 'source_backed' },
            { id: 'in_e2', text: 'Unified multi-maker checkout & payout splitting', provenance: 'source_backed' },
          ],
          outOfScope: [
            {
              id: 'out_e1',
              text: 'Native iOS/Android apps and automated international tax filing (pending Q-01)',
              provenance: 'synthetic_suggestion',
            },
          ],
          timeline: '6 weeks target Phase 1 launch',
          timelineProvenance: 'source_backed',
          budget: '$12,000 capped Phase 1 budget',
          budgetProvenance: 'source_backed',
          dependencies: [
            {
              id: 'dep_e1',
              text: 'All 25 studios complete Stripe Connect onboarding KYC before launch',
              provenance: 'synthetic_suggestion',
            },
          ],
        },
        activityLog: [
          {
            id: 'act_e1',
            projectId,
            timestamp: '2026-12-02 14:50',
            actor: 'Scope Creep Detector',
            summary: 'Flagged late CAD/GBP & tax filing addition against $12k baseline.',
            targetPage: 'risk-monitor',
            kind: 'scope',
          },
          {
            id: 'act_e2',
            projectId,
            timestamp: '2026-12-02 14:20',
            actor: 'Synthetic Fixture Loader',
            summary: 'Loaded NookCraft Marketplace scenario with 8 requirements and 1 currency conflict.',
            targetPage: 'workspace',
            kind: 'analysis',
          },
        ],
      };
      const baseline = project.approvedBaseline;
      if (baseline) baseline.approvedRequirements = project.requirements.filter(r => baseline.approvedRequirementIds.includes(r.id)).map(scopeSnapshot);
      return project;
    },
  },
  {
    key: 'mobile',
    title: 'PulseLoop Neighborhood Fitness App',
    subtitle: 'iOS & Android walking habit app with offline-first vs real-time leaderboard conflict and missing privacy specs.',
    clientName: 'Priya Nair · PulseLoop',
    domainTag: 'Consumer Mobile App',
    highlights: [
      'Technical contradiction: 100% offline subway usage vs instant real-time neighbor leaderboard',
      'Platform ambiguity: single vs dual native codebases within $18k–$22k pilot',
      'Missing Apple Health / Google Fit permissions & neighborhood geo-privacy boundaries',
    ],
    createProject: (): Project => {
      const projectId = 'proj_mobile_demo';
      const msgId = 'msg_mob_1';
      const project: Project = {
        id: projectId,
        name: 'PulseLoop Mobile Habit & Walk Tracker',
        clientName: 'Priya Nair · PulseLoop',
        domainTag: 'Consumer Mobile App',
        createdAt: '2026-12-03T09:00:00Z',
        isSyntheticFixture: true,
        fixtureScenarioKey: 'mobile',
        sourceMessages: [
          {
            id: msgId,
            projectId,
            senderLabel: 'Priya Nair',
            channel: 'slack',
            receivedAt: '2026-12-03 08:50',
            originalText: MOBILE_ORIGINAL_MESSAGE,
            isPrimary: true,
            isSyntheticFixture: true,
          },
        ],
        requirements: [
          {
            id: 'req_mb_1',
            projectId,
            code: 'REQ-01',
            title: 'Daily 15-minute walk logging, streaks, & block challenges',
            description:
              'Users can log daily 15-minute walks, earn streak badges, and join local neighborhood block challenges.',
            category: 'Core Habit Loop',
            status: 'confirmed',
            provenance: 'source_backed',
            evidenceRefs: [
              buildEvidence(
                'ev_mb_1',
                msgId,
                MOBILE_ORIGINAL_MESSAGE,
                'log daily 15-minute walks, earn streak badges, and join local block challenges with neighbors.'
              ),
            ],
            updatedAt: '2026-12-03T09:00:00Z',
          },
          {
            id: 'req_mb_2',
            projectId,
            code: 'REQ-02',
            title: 'Phone OTP & Apple Sign-In authentication',
            description: 'Quick onboarding flow supporting phone number SMS OTP and Apple Sign-In.',
            category: 'Authentication',
            status: 'confirmed',
            provenance: 'source_backed',
            evidenceRefs: [
              buildEvidence(
                'ev_mb_2',
                msgId,
                MOBILE_ORIGINAL_MESSAGE,
                'Onboarding needs to be quick with phone OTP or Apple Sign-In.'
              ),
            ],
            updatedAt: '2026-12-03T09:00:00Z',
          },
          {
            id: 'req_mb_3',
            projectId,
            code: 'REQ-03',
            title: '8-week pilot within $18k–$22k single codebase preference',
            description:
              'Cross-platform pilot targeting iOS and Android in 8 weeks inside $18,000–$22,000 budget.',
            category: 'Budget & Architecture',
            status: 'confirmed',
            provenance: 'source_backed',
            evidenceRefs: [
              buildEvidence(
                'ev_mb_3',
                msgId,
                MOBILE_ORIGINAL_MESSAGE,
                'Budget is flexible around $18k–$22k for an initial pilot in 8 weeks, though we\'d prefer not to maintain two separate codebases unless necessary.'
              ),
            ],
            updatedAt: '2026-12-03T09:00:00Z',
          },
          {
            id: 'req_mb_4',
            projectId,
            code: 'REQ-04',
            title: 'Complete offline operation in subway tunnels and parks',
            description: 'Core walk logging and viewing must function completely offline without cellular connectivity.',
            category: 'Offline & Sync',
            status: 'unclear',
            provenance: 'source_backed',
            uncertaintyReason: 'Sync conflict resolution rules and interaction with real-time leaderboard are undefined.',
            evidenceRefs: [
              buildEvidence(
                'ev_mb_4',
                msgId,
                MOBILE_ORIGINAL_MESSAGE,
                'Everything must work completely offline in subway tunnels and parks'
              ),
            ],
            updatedAt: '2026-12-03T09:00:00Z',
          },
          {
            id: 'req_mb_5',
            projectId,
            code: 'REQ-05',
            title: 'Real-time instant neighborhood leaderboard updates',
            description: 'Leaderboard updates immediately across all neighbors whenever anyone finishes a walk.',
            category: 'Social & Realtime',
            status: 'unclear',
            provenance: 'source_backed',
            uncertaintyReason: 'Incompatible with "everything must work completely offline" unless eventual-consistency sync is accepted.',
            evidenceRefs: [
              buildEvidence(
                'ev_mb_5',
                msgId,
                MOBILE_ORIGINAL_MESSAGE,
                'showing a real-time live neighborhood leaderboard that updates instantly when anyone finishes a walk.'
              ),
            ],
            updatedAt: '2026-12-03T09:00:00Z',
          },
          {
            id: 'req_mb_6',
            projectId,
            code: 'REQ-06',
            title: 'Push notification rules & Apple Health / Health Connect scope',
            description: 'Missing triggers/frequency for reminders and whether step count auto-syncs from HealthKit.',
            category: 'Device Integrations',
            status: 'missing',
            provenance: 'synthetic_gap',
            uncertaintyReason: 'Explicitly noted as "haven\'t locked down push notification rules or health kit permissions yet".',
            evidenceRefs: [
              buildEvidence(
                'ev_mb_6',
                msgId,
                MOBILE_ORIGINAL_MESSAGE,
                'haven\'t locked down push notification rules or health kit permissions yet'
              ),
            ],
            updatedAt: '2026-12-03T09:00:00Z',
          },
          {
            id: 'req_mb_7',
            projectId,
            code: 'REQ-07',
            title: 'Neighborhood boundary verification & location privacy policy',
            description: 'Missing rules for how "local block" is verified (ZIP code vs GPS radius) without exposing home addresses.',
            category: 'Privacy & Trust',
            status: 'missing',
            provenance: 'synthetic_gap',
            uncertaintyReason: 'Neighbor-facing leaderboards create PII exposure risk if exact walk routes or coordinates are shared.',
            evidenceRefs: [],
            updatedAt: '2026-12-03T09:00:00Z',
          },
        ],
        clarificationQuestions: [
          {
            id: 'cq_mb_1',
            projectId,
            code: 'Q-01',
            question:
              'Can offline walks be queued locally and synced to the neighborhood leaderboard once connectivity returns (eventual sync), rather than requiring instant live sync inside tunnels?',
            priority: 'critical',
            category: 'Offline vs Realtime Architecture',
            impactExplanation:
              'Clarifies that offline-first local storage + background sync satisfies both user stories without impossible network guarantees.',
            linkedRequirementIds: ['req_mb_4', 'req_mb_5'],
            status: 'open',
            suggestedReplyExample:
              'Yes! Logging walks offline and syncing the leaderboard automatically once back on Wi-Fi or 4G works great.',
          },
          {
            id: 'cq_mb_2',
            projectId,
            code: 'Q-02',
            question:
              'How should users join a "local block" challenge—via 5-digit ZIP/postal code selection or one-time coarse GPS radius—and should exact walk maps remain private?',
            priority: 'critical',
            category: 'Location Privacy',
            impactExplanation:
              'Required for App Store / Play Store privacy nutrition labels and user safety.',
            linkedRequirementIds: ['req_mb_1', 'req_mb_7'],
            status: 'open',
            suggestedReplyExample:
              'Use one-time neighborhood/ZIP selection only—never publish home coordinates or GPS routes to other neighbors.',
          },
          {
            id: 'cq_mb_3',
            projectId,
            code: 'Q-03',
            question:
              'For the 8-week pilot, do you want manual 15-minute walk check-ins/timer only, or automatic step import from Apple HealthKit and Android Health Connect?',
            priority: 'high',
            category: 'Device Permissions',
            impactExplanation:
              'HealthKit & Google Health Connect review adds 1–2 weeks to app store approval.',
            linkedRequirementIds: ['req_mb_6'],
            status: 'open',
            suggestedReplyExample:
              'Start with an in-app 15-minute walk timer and manual log for the 8-week pilot; defer HealthKit integration to v1.1.',
          },
          {
            id: 'cq_mb_4',
            projectId,
            code: 'Q-04',
            question:
              'Do you confirm React Native (single codebase for iOS & Android) fits your maintenance preference within the $18k–$22k pilot budget?',
            priority: 'medium',
            category: 'Tech Stack',
            impactExplanation:
              'Locks shared UI/offline database architecture before sprint 1.',
            linkedRequirementIds: ['req_mb_3'],
            status: 'open',
            suggestedReplyExample:
              'Confirmed—React Native single codebase for iOS and Android is ideal.',
          },
        ],
        clarificationReplies: [],
        proposedChanges: [],
        approvedBaseline: {
          id: 'base_mb_1',
          projectId,
          version: 'v1.0-draft',
          lockedAt: '2026-12-03T09:30:00Z',
          approvedBy: 'Mobile Tech Lead',
          approvedRequirementIds: ['req_mb_1', 'req_mb_2', 'req_mb_3'],
          baselineBudget: '$18,000–$22,000',
          baselineTimeline: '8 weeks (Pilot)',
          summary: 'Cross-platform mobile pilot with walk logging, streaks, block challenges, and OTP/Apple login.',
        },
        conflicts: [
          {
            id: 'conf_mb_1',
            projectId,
            code: 'CNF-01',
            title: '100% offline tunnel mode vs instant live neighborhood leaderboard',
            severity: 'medium',
            explanation:
              'Offline devices cannot receive or broadcast real-time leaderboard updates simultaneously; requires queued local writes + background sync when online.',
            requirementAId: 'req_mb_4',
            requirementBId: 'req_mb_5',
            evidenceA: buildEvidence(
              'ev_conf_mb_a',
              msgId,
              MOBILE_ORIGINAL_MESSAGE,
              'Everything must work completely offline in subway tunnels and parks'
            ),
            evidenceB: buildEvidence(
              'ev_conf_mb_b',
              msgId,
              MOBILE_ORIGINAL_MESSAGE,
              'showing a real-time live neighborhood leaderboard that updates instantly when anyone finishes a walk.'
            ),
            status: 'open',
          },
        ],
        scopeChanges: [],
        acceptanceCriteria: [
          {
            id: 'ac_mb_1',
            projectId,
            code: 'AC-01',
            requirementId: 'req_mb_1',
            requirementCode: 'REQ-01',
            given: 'An onboarded user logs a 15-minute walk on consecutive days',
            when: 'Day 3 walk is saved',
            then: 'The user streak counter increments to 3 and unlocks the 3-day badge without duplicate entries',
            verificationMethod: 'Unit & E2E streak state verification',
            provenance: 'source_backed',
            approved: true,
          },
          {
            id: 'ac_mb_2',
            projectId,
            code: 'AC-02',
            requirementId: 'req_mb_2',
            requirementCode: 'REQ-02',
            given: 'A new user installs PulseLoop on iOS or Android',
            when: 'They choose Phone OTP or Apple Sign-In',
            then: 'Account creation completes in under 30 seconds and persists session across app restarts',
            verificationMethod: 'TestFlight & Android internal build smoke test (Synthetic Suggestion)',
            provenance: 'synthetic_suggestion',
            approved: false,
          },
        ],
        finalBrief: {
          overview:
            'Deliver an 8-week cross-platform pilot of PulseLoop for iOS and Android enabling neighborhood residents to log 15-minute walks, maintain streak badges, and participate in local block challenges.',
          overviewProvenance: 'source_backed',
          objectives: [
            {
              id: 'obj_m1',
              text: 'Build a calm, low-friction daily walk logger with streak badges and block challenges.',
              provenance: 'source_backed',
              sourceEvidenceCode: 'REQ-01',
            },
            {
              id: 'obj_m2',
              text: 'Streamline sign-up via Phone OTP and Apple Sign-In.',
              provenance: 'source_backed',
              sourceEvidenceCode: 'REQ-02',
            },
          ],
          deliverables: [
            { id: 'del_m1', text: 'Single-codebase iOS & Android pilot app', provenance: 'source_backed' },
            { id: 'del_m2', text: 'OTP & Apple Sign-In onboarding flow', provenance: 'source_backed' },
            { id: 'del_m3', text: 'Offline-capable local walk queue with sync indicator', provenance: 'synthetic_suggestion' },
          ],
          inScope: [
            { id: 'in_m1', text: 'Daily 15-min walk tracking & streak badges', provenance: 'source_backed' },
            { id: 'in_m2', text: 'Neighborhood block challenges', provenance: 'source_backed' },
          ],
          outOfScope: [
            {
              id: 'out_m1',
              text: 'Wearable smartwatch companion apps & HealthKit deep sync (pending Q-03)',
              provenance: 'synthetic_suggestion',
            },
          ],
          timeline: '8 weeks pilot build',
          timelineProvenance: 'source_backed',
          budget: '$18,000–$22,000 pilot range',
          budgetProvenance: 'source_backed',
          dependencies: [
            {
              id: 'dep_m1',
              text: 'Apple Developer & Google Play Console organization accounts ready in Week 1',
              provenance: 'synthetic_suggestion',
            },
          ],
        },
        activityLog: [
          {
            id: 'act_m1',
            projectId,
            timestamp: '2026-12-03 09:05',
            actor: 'Conflict Engine',
            summary: 'Flagged offline tunnel mode vs real-time instant leaderboard contradiction.',
            targetPage: 'risk-monitor',
            kind: 'conflict',
          },
          {
            id: 'act_m2',
            projectId,
            timestamp: '2026-12-03 09:00',
            actor: 'Synthetic Fixture Loader',
            summary: 'Loaded PulseLoop Mobile scenario with 7 requirements and 4 clarification questions.',
            targetPage: 'workspace',
            kind: 'analysis',
          },
        ],
      };
      const baseline = project.approvedBaseline;
      if (baseline) baseline.approvedRequirements = project.requirements.filter(r => baseline.approvedRequirementIds.includes(r.id)).map(scopeSnapshot);
      return project;
    },
  },
];

export const NEW_PROJECT_SYNTHETIC_SAMPLE = {
  projectName: 'BrightLeaf Dental Clinic Portal',
  clientName: 'Dr. Kavita Rao · BrightLeaf Dental',
  domainTag: 'Healthcare & Appointments',
  requestText: `Hi, we need a new patient booking portal for BrightLeaf Dental within 5 weeks.

Patients must be able to pick a dentist, choose a cleaning or consultation slot, and receive automated SMS reminders 24 hours before their visit. We also want a simple staff calendar view to reschedule bookings.

Keep the visual style calm and trustworthy, and make sure the system is super fast and secure. Our budget is around ₹1,20,000.

Actually, we might also need full insurance claims processing and live video tele-dentistry inside the same ₹1,20,000 Phase 1 if possible.`,
};
