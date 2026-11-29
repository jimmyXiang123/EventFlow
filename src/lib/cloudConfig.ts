/* WorkBuddy cloud service client. */

import { createWorkBuddyCloud } from '@tencent-ai/workbuddy-cloud-sdk'
import type { ChangeRequest, Task } from '../domain/types'

/*
 * Database shape for the SDK generics (supabase-style). It mirrors exactly
 * what the management plane created: projects / requests / profiles tables
 * and the set_task_status function.
 */
export interface CloudDatabase {
  Tables: {
    projects: {
      Row: {
        id: string
        owner_id: string
        owner_name: string | null
        name: string
        kind: 'personal' | 'team'
        tasks: Task[]
        start_date: string
        end_date: string
        last_opened: string
        created_at: string
        updated_at: string
      }
      Insert: Record<string, unknown>
      Update: Record<string, unknown>
      Relationships: []
    }
    requests: {
      Row: {
        id: string
        project_id: string
        task_id: string
        author_id: string
        patch: ChangeRequest['patch']
        base: ChangeRequest['base']
        status: ChangeRequest['status']
        created_at: string
        reviewed_by: string | null
        reviewed_at: string | null
      }
      Insert: Record<string, unknown>
      Update: Record<string, unknown>
      Relationships: []
    }
    profiles: {
      Row: { id: string; name: string; created_at: string }
      Insert: Record<string, unknown>
      Update: Record<string, unknown>
      Relationships: []
    }
    project_faves: {
      Row: { user_id: string; project_id: string; created_at: string }
      Insert: Record<string, unknown>
      Update: Record<string, unknown>
      Relationships: []
    }
  }
  Views: Record<string, never>
  Functions: {
    set_task_status: {
      Args: { p_project_id: string; p_task_id: string; p_status: string }
      Returns: boolean
    }
  }
}

const publicConfig = {
  endpoint: 'https://eventflow.app.workbuddy.host',
  oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
  publishableKey: 'wbpk_NiYDOr40EAkO1VTMQhJTqK_abgZa7hAcX3nN52FlNi1ib5PTVAYRIir',
}

/*
 * Cloud mode is the published origin. Local dev (5199) keeps the prototype's
 * localStorage behaviour and the vite GLM proxy, so the existing checks and a
 * offline demo both continue to work.
 */
export const CLOUD_MODE = (() => {
  try {
    return location.hostname === 'eventflow.app.workbuddy.host'
  } catch {
    return false
  }
})()

export const cloud = CLOUD_MODE
  ? createWorkBuddyCloud<CloudDatabase>({
      endpoint: publicConfig.endpoint,
      oauthRelayBaseUrl: publicConfig.oauthRelayBaseUrl,
      publishableKey: publicConfig.publishableKey,
    })
  : null
