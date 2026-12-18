import { criterionEligible } from '../utils/briefReview';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SYNTHETIC_SCENARIOS } from '../data/syntheticFixtures';
import {
  type BackendHealthStatus,
  briefApiService,
  type RequestedAnalysisMode,
  type ServiceMetadata,
} from '../services/briefApiService';
import {
  AcceptanceCriterion,
  AppPage,
  FinalBriefDocument,
  Project,
  ProposedChange,
  Requirement,
  RequirementStatus,
  ScopeChangeDecision,
} from '../types/briefready';
import {
  appendActivityEvent,
  applyAcceptProposedChange,
  applyAddMissingOrUnclearRequirement,
  applyAddSuggestedDependencies,
  applyDecideDependency,
  applyDecideScopeChange,
  applyLockScopeBaseline,
  applyProposeDependency,
  applyRecordClarificationReply,
  applyRejectProposedChange,
  applyRemoveAcceptanceCriterion,
  applyRemoveDependency,
  nextCriterionNumber,
  applyReopenConflict,
  applyResolveConflict,
  applyUndoProposedChange,
  applyUndoScopeChangeDecision,
  applyUpdateRequirement,
  type TransitionResult,
} from '../utils/projectTransitions';
import type { Dependency } from '../utils/dependencyGraph';
import { createStableId } from '../utils/scoring';

export interface ActionFeedback {
  ok: boolean;
  error?: string;
}

interface ProjectStoreContextValue {
  projects: Project[];
  activeProject: Project;
  activeProjectId: string;
  currentPage: AppPage;
  theme: 'light' | 'dark';
  selectedRequirementId: string | null;
  backendHealth: BackendHealthStatus;
  refreshBackendHealth: () => Promise<void>;
  setCurrentPage: (page: AppPage) => void;
  setActiveProjectId: (projectId: string) => void;
  setSelectedRequirementId: (reqId: string | null) => void;
  toggleTheme: () => void;
  loadScenarioProject: (key: 'bakery' | 'ecommerce' | 'mobile', targetPage?: AppPage) => void;
  addAnalyzedProject: (project: Project) => void;
  updateRequirement: (
    reqId: string,
    updates: Partial<Pick<Requirement, 'title' | 'description' | 'category' | 'status' | 'uncertaintyReason'>>
  ) => ActionFeedback;
  addMissingOrUnclearRequirement: (input: {
    title: string;
    description: string;
    category: string;
    status: RequirementStatus;
  }) => ActionFeedback;
  submitClarificationReply: (
    questionId: string,
    replyText: string,
    mode?: RequestedAnalysisMode
  ) => Promise<{ proposedChange: ProposedChange; meta: ServiceMetadata } | null>;
  acceptProposedChange: (changeId: string) => ActionFeedback;
  rejectProposedChange: (changeId: string) => ActionFeedback;
  undoProposedChange: (changeId: string) => ActionFeedback;
  resolveConflict: (
    conflictId: string,
    choice: 'keep_a' | 'keep_b' | 'custom',
    resolutionNote: string
  ) => ActionFeedback;
  reopenConflict: (conflictId: string) => ActionFeedback;
  lockScopeBaseline: (summary?: string) => void;
  addFollowUpScopeRequest: (
    followUpText: string,
    mode?: RequestedAnalysisMode
  ) => Promise<ServiceMetadata | void>;
  decideScopeChange: (
    scopeChangeId: string,
    decision: ScopeChangeDecision,
    note?: string
  ) => ActionFeedback;
  undoScopeChangeDecision: (scopeChangeId: string) => ActionFeedback;
  updateFinalBrief: (updates: Partial<FinalBriefDocument>) => void;
  toggleCriterionApproval: (criterionId: string) => void;
  updateAcceptanceCriterion: (criterionId: string, updates: Partial<AcceptanceCriterion>) => void;
  removeAcceptanceCriterion: (criterionId: string) => void;
  addAcceptanceCriterion: (input: {
    given: string;
    when: string;
    then: string;
    verificationMethod: string;
    requirementId?: string;
  }) => void;
  generateAdditionalAcceptanceCriteria: (
    mode?: RequestedAnalysisMode
  ) => Promise<ServiceMetadata>;
  proposeDependency: (input: {
    spaceId: string;
    from: string;
    to: string;
    kind: Dependency['kind'];
    explanation: string;
    uncertainty: string;
    evidence: string;
    origin: Dependency['origin'];
  }) => ActionFeedback & { project?: Project };
  addSuggestedDependencies: (spaceId: string, suggestions: Dependency[], actorLabel?: string) => ActionFeedback & { addedCount?: number; project?: Project };
  decideDependency: (spaceId: string, from: string, to: string, decision: 'approved' | 'rejected', actor?: string) => ActionFeedback & { project?: Project };
  removeDependency: (spaceId: string, from: string, to: string) => ActionFeedback & { project?: Project };
  navigateToEvidence: (requirementId: string) => void;
}

const ProjectStoreContext = createContext<ProjectStoreContextValue | null>(null);

function buildInitialProjects(): Project[] {
  // Projects stay strictly in memory. Load the primary Bakery synthetic scenario by default.
  return [SYNTHETIC_SCENARIOS[0].createProject()];
}

export const ProjectStoreProvider: React.FC<{ children: React.ReactNode; initialProject?:Project }> = ({ children, initialProject }) => {
  const [projects, setProjects] = useState<Project[]>(()=>initialProject ? [initialProject] : buildInitialProjects());
  const [activeProjectId, setActiveProjectId] = useState<string>(() => initialProject?.id ?? 'proj_bakery_demo');
  const [currentPage, setCurrentPage] = useState<AppPage>(() => initialProject ? 'workspace' : typeof window !== 'undefined' && /^#connect(?:$|\?invite=[0-9a-f]{64}$)/.test(window.location.hash) ? 'connect' : 'dashboard');
  useEffect(() => {
    if(initialProject) return;
    if (currentPage === 'connect' && !window.location.hash.startsWith('#connect')) window.history.replaceState(null, '', '#connect');
    else if (currentPage !== 'connect' && window.location.hash.startsWith('#connect')) window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }, [currentPage]);
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [selectedRequirementId, setSelectedRequirementId] = useState<string | null>(null);
  const [backendHealth, setBackendHealth] = useState<BackendHealthStatus>({
    ok: true,
    geminiConfigured: false,
    model: 'checking...',
    budget: { used: 0, limit: 250, remaining: 250 },
  });

  const projectsRef = useRef<Project[]>(projects);
  projectsRef.current = projects;

  const healthSequence = useRef(0);
  const generations = useRef(new Map<string, number>());
  const refreshBackendHealth = useCallback(async () => {
    const version = ++healthSequence.current;
    const status = await briefApiService.checkHealth();
    if (version !== healthSequence.current) return;
    setBackendHealth(status);
  }, []);

  useEffect(() => {
    void refreshBackendHealth();
  }, [refreshBackendHealth]);

  useEffect(() => {
    if(initialProject) return;
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const activeProject = useMemo(() => {
    return projects.find((p) => p.id === activeProjectId) ?? projects[0];
  }, [projects, activeProjectId]);

  const activeProjectIdRef = useRef<string>(activeProject.id);
  activeProjectIdRef.current = activeProject.id;

  const updateActiveProject = useCallback((updater: (project: Project) => Project, targetId = activeProjectIdRef.current) => {
    setProjects((prev) => prev.map((proj) => (proj.id === targetId ? updater(proj) : proj)));
  }, []);

  const runGuardedTransition = useCallback(
    (fn: (project: Project) => TransitionResult): ActionFeedback => {
      const targetId = activeProjectIdRef.current;
      const current = projectsRef.current.find((p) => p.id === targetId) ?? projectsRef.current[0];
      if (!current) {
        return { ok: false, error: 'No active project available.' };
      }
      const res = fn(current);
      if (res.ok) {
        setProjects((prev) =>
          prev.map((proj) => (proj.id === targetId ? fn(proj).project : proj))
        );
      }
      return { ok: res.ok, error: res.error };
    },
    []
  );

  const loadScenarioProject = useCallback(
    (key: 'bakery' | 'ecommerce' | 'mobile', targetPage: AppPage = 'workspace') => {
      const scenario = SYNTHETIC_SCENARIOS.find((s) => s.key === key);
      if (!scenario) return;
      const freshProject = scenario.createProject();
      generations.current.set(freshProject.id, (generations.current.get(freshProject.id) ?? 0) + 1);

      setProjects((prev) => {
        const exists = prev.some((p) => p.id === freshProject.id);
        if (exists) {
          return prev.map((p) => (p.id === freshProject.id ? freshProject : p));
        }
        return [freshProject, ...prev];
      });
      setActiveProjectId(freshProject.id);
      setSelectedRequirementId(freshProject.requirements[0]?.id ?? null);
      setCurrentPage(targetPage);
    },
    []
  );

  const addAnalyzedProject = useCallback(
    (project: Project) => {
      setProjects((prev) => [project, ...prev]);
      setActiveProjectId(project.id);
      setSelectedRequirementId(project.requirements[0]?.id ?? null);
      void refreshBackendHealth();
    },
    [refreshBackendHealth]
  );

  const updateRequirement = useCallback(
    (
      reqId: string,
      updates: Partial<Pick<Requirement, 'title' | 'description' | 'category' | 'status' | 'uncertaintyReason'>>
    ): ActionFeedback => {
      return runGuardedTransition((project) => applyUpdateRequirement(project, reqId, updates));
    },
    [runGuardedTransition]
  );

  const addMissingOrUnclearRequirement = useCallback(
    (input: { title: string; description: string; category: string; status: RequirementStatus }): ActionFeedback => {
      return runGuardedTransition((project) => applyAddMissingOrUnclearRequirement(project, input));
    },
    [runGuardedTransition]
  );

  const submitClarificationReply = useCallback(
    async (questionId: string, replyText: string, mode: RequestedAnalysisMode = 'auto') => {
      const question = activeProject.clarificationQuestions.find((q) => q.id === questionId);
      if (!question || !replyText.trim()) return null;

      const generation = generations.current.get(activeProject.id);
      const { proposedChange, reply, meta } = await briefApiService.generateClarificationDiff(
        activeProject,
        question,
        replyText,
        mode
      );

      if (generation !== generations.current.get(activeProject.id)) return null;
      updateActiveProject((project) =>
        applyRecordClarificationReply(
          project,
          question.code,
          questionId,
          reply,
          proposedChange,
          meta
        ), activeProject.id
      );

      void refreshBackendHealth();
      return { proposedChange, meta };
    },
    [activeProject, updateActiveProject, refreshBackendHealth]
  );

  const acceptProposedChange = useCallback(
    (changeId: string): ActionFeedback => {
      return runGuardedTransition((project) => applyAcceptProposedChange(project, changeId));
    },
    [runGuardedTransition]
  );

  const rejectProposedChange = useCallback(
    (changeId: string): ActionFeedback => {
      return runGuardedTransition((project) => applyRejectProposedChange(project, changeId));
    },
    [runGuardedTransition]
  );

  const undoProposedChange = useCallback(
    (changeId: string): ActionFeedback => {
      return runGuardedTransition((project) => applyUndoProposedChange(project, changeId));
    },
    [runGuardedTransition]
  );

  const resolveConflict = useCallback(
    (conflictId: string, choice: 'keep_a' | 'keep_b' | 'custom', resolutionNote: string): ActionFeedback => {
      return runGuardedTransition((project) =>
        applyResolveConflict(project, conflictId, choice, resolutionNote)
      );
    },
    [runGuardedTransition]
  );

  const reopenConflict = useCallback(
    (conflictId: string): ActionFeedback => {
      return runGuardedTransition((project) => applyReopenConflict(project, conflictId));
    },
    [runGuardedTransition]
  );

  const lockScopeBaseline = useCallback(
    (summary?: string) => {
      updateActiveProject((project) => applyLockScopeBaseline(project, summary));
    },
    [updateActiveProject]
  );

  const addFollowUpScopeRequest = useCallback(
    async (followUpText: string, mode: RequestedAnalysisMode = 'auto') => {
      if (!followUpText.trim()) return;
      const generation = generations.current.get(activeProject.id);
      const { scopeChange: detected, meta } = await briefApiService.detectScopeCreepFromFollowUp(
        activeProject,
        followUpText,
        mode
      );
      if (generation !== generations.current.get(activeProject.id)) return;
      updateActiveProject((project) => ({
        ...project,
        scopeChanges: [detected, ...project.scopeChanges],
        activityLog: appendActivityEvent(
          project,
          meta.mode === 'gemini_live'
            ? `Scope Creep Detector (${meta.model ?? 'Gemini'})`
            : 'Scope Creep Detector (Fallback)',
          `Detected follow-up request ${detected.code}: "${detected.title}".`,
          'risk-monitor',
          'scope'
        ),
      }), activeProject.id);
      void refreshBackendHealth();
      return meta;
    },
    [activeProject, updateActiveProject, refreshBackendHealth]
  );

  const decideScopeChange = useCallback(
    (scopeChangeId: string, decision: ScopeChangeDecision, note?: string): ActionFeedback => {
      return runGuardedTransition((project) =>
        applyDecideScopeChange(project, scopeChangeId, decision, note)
      );
    },
    [runGuardedTransition]
  );

  const undoScopeChangeDecision = useCallback(
    (scopeChangeId: string): ActionFeedback => {
      return runGuardedTransition((project) => applyUndoScopeChangeDecision(project, scopeChangeId));
    },
    [runGuardedTransition]
  );

  const updateFinalBrief = useCallback(
    (updates: Partial<FinalBriefDocument>) => {
      updateActiveProject((project) => ({
        ...project,
        finalBrief: {
          ...project.finalBrief,
          ...updates,
          fieldOwners: {
            ...project.finalBrief.fieldOwners,
            ...(updates.budget !== undefined && { budget: 'editor' }),
            ...(updates.timeline !== undefined && { timeline: 'editor' }),
          },
        },
        activityLog: appendActivityEvent(
          project,
          'Brief Editor',
          'Edited Final Brief section content.',
          'final-brief',
          'brief'
        ),
      }));
    },
    [updateActiveProject]
  );

  const toggleCriterionApproval = useCallback(
    (criterionId: string) => {
      updateActiveProject((project) => ({
        ...project,
        acceptanceCriteria: project.acceptanceCriteria.map((ac) =>
          ac.id === criterionId && criterionEligible(ac, project.requirements) ? { ...ac, approved: !ac.approved } : ac
        ),
      }));
    },
    [updateActiveProject]
  );

  const updateAcceptanceCriterion = useCallback(
    (criterionId: string, updates: Partial<AcceptanceCriterion>) => {
      updateActiveProject((project) => ({
        ...project,
        acceptanceCriteria: project.acceptanceCriteria.map((ac) =>
          ac.id === criterionId && Object.entries(updates).some(([key, value]) => ac[key as keyof AcceptanceCriterion] !== value)
            ? { ...ac, ...updates, provenance: 'user_authored', approved: false } : ac
        ),
      }));
    },
    [updateActiveProject]
  );

  const removeAcceptanceCriterion = useCallback(
    (criterionId: string) => {
      updateActiveProject((project) => applyRemoveAcceptanceCriterion(project, criterionId));
    },
    [updateActiveProject]
  );

  const addAcceptanceCriterion = useCallback(
    (input: {
      given: string;
      when: string;
      then: string;
      verificationMethod: string;
      requirementId?: string;
    }) => {
      updateActiveProject((project) => {
        const linkedReq = project.requirements.find((r) => r.id === input.requirementId);
        const newAc: AcceptanceCriterion = {
          id: createStableId('ac'),
          projectId: project.id,
          code: `AC-${String(nextCriterionNumber(project.acceptanceCriteria)).padStart(2, '0')}`,
          requirementId: linkedReq?.id,
          requirementCode: linkedReq?.code,
          given: input.given.trim(),
          when: input.when.trim(),
          then: input.then.trim(),
          verificationMethod: input.verificationMethod.trim() || 'Manual QA check',
          provenance: 'user_authored',
          approved: !input.requirementId || linkedReq?.status === 'confirmed',
        };
        return {
          ...project,
          acceptanceCriteria: [...project.acceptanceCriteria, newAc],
        };
      });
    },
    [updateActiveProject]
  );

  const generateAdditionalAcceptanceCriteria = useCallback(
    async (mode: RequestedAnalysisMode = 'auto') => {
      const generation = generations.current.get(activeProject.id);
      const { criteria: generated, meta } = await briefApiService.generateSmartAcceptanceCriteria(
        activeProject,
        mode
      );
      if (generation !== generations.current.get(activeProject.id)) throw new Error('Scenario was reloaded.');
      updateActiveProject((project) => ({
        ...project,
        acceptanceCriteria: [...project.acceptanceCriteria, ...generated.map((criterion, index) => ({
          ...criterion, code: 'AC-' + String(nextCriterionNumber(project.acceptanceCriteria) + index).padStart(2, '0'),
        }))],
        activityLog: appendActivityEvent(
          project,
          meta.mode === 'gemini_live'
            ? `Smart Acceptance Generator (${meta.model ?? 'Gemini'})`
            : 'Smart Acceptance Generator (Fallback)',
          `Generated ${generated.length} draft acceptance criteria (${
            meta.mode === 'gemini_live' ? 'Gemini Draft' : 'Deterministic Draft'
          }).`,
          'final-brief',
          'brief'
        ),
      }), activeProject.id);
      void refreshBackendHealth();
      return meta;
    },
    [activeProject, updateActiveProject, refreshBackendHealth]
  );

  const proposeDependency = useCallback(
    (input: {
      spaceId: string;
      from: string;
      to: string;
      kind: Dependency['kind'];
      explanation: string;
      uncertainty: string;
      evidence: string;
      origin: Dependency['origin'];
    }): ActionFeedback & { project?: Project } => {
      const targetId = activeProjectIdRef.current;
      const current = projectsRef.current.find((p) => p.id === targetId) ?? projectsRef.current[0];
      if (!current) return { ok: false, error: 'No active project available.' };
      const res = applyProposeDependency(current, input);
      if (res.ok) {
        setProjects((prev) => prev.map((proj) => (proj.id === targetId ? res.project : proj)));
        return { ok: true, project: res.project };
      }
      return { ok: false, error: res.error };
    },
    []
  );

  const addSuggestedDependencies = useCallback(
    (spaceId: string, suggestions: Dependency[], actorLabel?: string): ActionFeedback & { addedCount?: number; project?: Project } => {
      const targetId = activeProjectIdRef.current;
      const current = projectsRef.current.find((p) => p.id === targetId) ?? projectsRef.current[0];
      if (!current) {
        return { ok: false, error: 'No active project available.' };
      }
      const res = applyAddSuggestedDependencies(current, spaceId, suggestions, actorLabel);
      if (res.ok) {
        setProjects((prev) =>
          prev.map((proj) => (proj.id === targetId ? res.project : proj))
        );
        return { ok: true, addedCount: res.addedCount, project: res.project };
      }
      return { ok: false, error: res.error, addedCount: res.addedCount };
    },
    []
  );

  const decideDependency = useCallback(
    (spaceId: string, from: string, to: string, decision: 'approved' | 'rejected', actor?: string): ActionFeedback & { project?: Project } => {
      const targetId = activeProjectIdRef.current;
      const current = projectsRef.current.find((p) => p.id === targetId) ?? projectsRef.current[0];
      if (!current) return { ok: false, error: 'No active project available.' };
      const res = applyDecideDependency(current, spaceId, from, to, decision, actor);
      if (res.ok) {
        setProjects((prev) => prev.map((proj) => (proj.id === targetId ? res.project : proj)));
        return { ok: true, project: res.project };
      }
      return { ok: false, error: res.error };
    },
    []
  );

  const removeDependency = useCallback(
    (spaceId: string, from: string, to: string): ActionFeedback & { project?: Project } => {
      const targetId = activeProjectIdRef.current;
      const current = projectsRef.current.find((p) => p.id === targetId) ?? projectsRef.current[0];
      if (!current) return { ok: false, error: 'No active project available.' };
      const res = applyRemoveDependency(current, spaceId, from, to);
      if (res.ok) {
        setProjects((prev) => prev.map((proj) => (proj.id === targetId ? res.project : proj)));
        return { ok: true, project: res.project };
      }
      return { ok: false, error: res.error };
    },
    []
  );

  const navigateToEvidence = useCallback((requirementId: string) => {
    setSelectedRequirementId(requirementId);
    setCurrentPage('workspace');
  }, []);

  const value: ProjectStoreContextValue = {
    projects,
    activeProject,
    activeProjectId: activeProject.id,
    currentPage,
    theme,
    selectedRequirementId,
    backendHealth,
    refreshBackendHealth,
    setCurrentPage,
    setActiveProjectId,
    setSelectedRequirementId,
    toggleTheme,
    loadScenarioProject,
    addAnalyzedProject,
    updateRequirement,
    addMissingOrUnclearRequirement,
    submitClarificationReply,
    acceptProposedChange,
    rejectProposedChange,
    undoProposedChange,
    resolveConflict,
    reopenConflict,
    lockScopeBaseline,
    addFollowUpScopeRequest,
    decideScopeChange,
    undoScopeChangeDecision,
    updateFinalBrief,
    toggleCriterionApproval,
    updateAcceptanceCriterion,
    removeAcceptanceCriterion,
    addAcceptanceCriterion,
    generateAdditionalAcceptanceCriteria,
    proposeDependency,
    addSuggestedDependencies,
    decideDependency,
    removeDependency,
    navigateToEvidence,
  };

  return <ProjectStoreContext.Provider value={value}>{children}</ProjectStoreContext.Provider>;
};

export function useProjectStore(): ProjectStoreContextValue {
  const ctx = useContext(ProjectStoreContext);
  if (!ctx) {
    throw new Error('useProjectStore must be used within ProjectStoreProvider');
  }
  return ctx;
}
