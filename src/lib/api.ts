import { auth } from './firebase.ts';
import type {
  AuthUser,
  MandatoryFieldKey,
  ProjectDetail,
  ProjectSummary,
  RequirementItem,
  ScopeComparisonResult,
  TbcBrief,
} from '../shared/types.ts';

// In-memory session token for email/password authentication (never stored in localStorage)
let inMemoryToken: string | null = null;

export function setInMemoryAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getInMemoryAuthToken(): string | null {
  return inMemoryToken;
}

async function resolveBearerToken(): Promise<string> {
  if (inMemoryToken) {
    return inMemoryToken;
  }
  await auth.authStateReady();
  const fbUser = auth.currentUser;
  if (fbUser) {
    return fbUser.getIdToken();
  }
  throw new Error('Authentication required. Please sign in.');
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  authenticated = true,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (authenticated) {
    const token = await resolveBearerToken();
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch {
    throw new Error('Network error: Unable to reach the BriefReady server. Please check your connection.');
  }

  const text = await response.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      if (!response.ok) {
        throw new Error(`Server returned status ${response.status}`);
      }
    }
  }

  if (!response.ok) {
    const msg =
      typeof data['error'] === 'string'
        ? data['error']
        : `Request failed with status ${response.status}`;
    throw new Error(msg);
  }

  return data as T;
}

export const authApi = {
  register(payload: { email: string; password: string; fullName: string }) {
    return apiRequest<{ token: string; user: AuthUser }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
      false,
    );
  },
  login(payload: { email: string; password: string }) {
    return apiRequest<{ token: string; user: AuthUser }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
      false,
    );
  },
  forgotPassword(email: string) {
    return apiRequest<{ message: string; recoveryCode: string | null }>(
      '/api/auth/forgot-password',
      { method: 'POST', body: JSON.stringify({ email }) },
      false,
    );
  },
  resetPassword(payload: { email: string; resetCode: string; newPassword: string }) {
    return apiRequest<{ message: string }>(
      '/api/auth/reset-password',
      { method: 'POST', body: JSON.stringify(payload) },
      false,
    );
  },
  me() {
    return apiRequest<{ user: AuthUser }>('/api/auth/me', { method: 'GET' }, true);
  },
};

export const projectsApi = {
  list() {
    return apiRequest<{ projects: ProjectSummary[] }>('/api/projects', { method: 'GET' });
  },
  get(projectId: number) {
    return apiRequest<{ project: ProjectDetail }>(`/api/projects/${projectId}`, {
      method: 'GET',
    });
  },
  analyze(payload: {
    projectName: string;
    clientName: string;
    sourceChannel: string;
    requestText: string;
    customTerms?: string[];
  }) {
    return apiRequest<{ project: ProjectDetail }>('/api/projects/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  update(
    projectId: number,
    payload: {
      projectName?: string;
      clientName?: string;
      brief?: TbcBrief;
      mandatoryFields?: MandatoryFieldKey[];
      customAmbiguityTerms?: string[];
    },
  ) {
    return apiRequest<{ project: ProjectDetail }>(`/api/projects/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  remove(projectId: number) {
    return apiRequest<{ deleted: boolean }>(`/api/projects/${projectId}`, {
      method: 'DELETE',
    });
  },
  addRequirement(projectId: number, payload: Omit<RequirementItem, 'id'>) {
    return apiRequest<{ project: ProjectDetail }>(`/api/projects/${projectId}/requirements`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateRequirement(
    projectId: number,
    reqId: number,
    payload: Partial<
      Pick<
        RequirementItem,
        'requirementName' | 'description' | 'status' | 'resolved' | 'notes' | 'category'
      >
    >,
  ) {
    return apiRequest<{ project: ProjectDetail }>(
      `/api/projects/${projectId}/requirements/${reqId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  },
  deleteRequirement(projectId: number, reqId: number) {
    return apiRequest<{ project: ProjectDetail }>(
      `/api/projects/${projectId}/requirements/${reqId}`,
      {
        method: 'DELETE',
      },
    );
  },
  updateQuestion(
    projectId: number,
    questionId: number,
    payload: { question?: string; priority?: 'critical' | 'important' | 'optional'; resolved?: boolean },
  ) {
    return apiRequest<{ project: ProjectDetail }>(
      `/api/projects/${projectId}/questions/${questionId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  },
  regenerateQuestions(projectId: number) {
    return apiRequest<{ project: ProjectDetail }>(
      `/api/projects/${projectId}/questions/regenerate`,
      {
        method: 'POST',
      },
    );
  },
  compareScope(projectId: number, payload: { revisionLabel: string; updatedRequest: string }) {
    return apiRequest<{ project: ProjectDetail; comparison: ScopeComparisonResult }>(
      `/api/projects/${projectId}/scope-compare`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },
};
