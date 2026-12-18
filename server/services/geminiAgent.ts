/**
 * Gemini Antigravity Studio Agent (Clone)
 * Powered by @google/genai v3.9+ Interactions API with real function calling.
 * Lets every 24K Biz Card user & admin edit their VCard, switch luxury templates,
 * configure their 5 profile links, build/rewrite/toggle their OpenFunnel Smart Quiz Funnel,
 * configure 2-way Walkie-Talkie comms, and query live Trackify & Affiliate metrics via natural chat.
 */
import { GoogleGenAI } from '@google/genai';
import { v4 as uuidv4 } from 'uuid';
import { db, buildDefaultFunnelJson } from '../db.js';
import { fetchLinkPreview } from './linkPreview.js';
import { getTrackifySummary } from './trackify.js';

const AGENT_TOOLS = [
  {
    type: 'function' as const,
    name: 'update_vcard',
    description:
      'Update any field on the user’s luxury 24K VCard and public profile: template_id (obsidian-24k, champagne-atelier, royal-emerald, crimson-monarch, titanium-glass, sapphire-sovereign, amethyst-royale, rosegold-blush, bronze-imperial, arctic-pearl), display_name, title_line_1, title_line_2, title_line_3, company, tagline, bio, phone, email_public, website, linkedin, instagram, location, portrait_url, avatar_url, avatar_position, badge_label, accent_color, walkie_enabled, walkie_status.',
    parameters: {
      type: 'object',
      properties: {
        template_id: {
          type: 'string',
          enum: [
            'obsidian-24k', 'champagne-atelier', 'royal-emerald', 'crimson-monarch', 'titanium-glass',
            'sapphire-sovereign', 'amethyst-royale', 'rosegold-blush', 'bronze-imperial', 'arctic-pearl',
          ],
          description: 'Luxury VCard & matching full-page profile theme (10 custom color editions).',
        },
        display_name: { type: 'string' },
        title_line_1: { type: 'string' },
        title_line_2: { type: 'string' },
        title_line_3: { type: 'string' },
        company: { type: 'string' },
        tagline: { type: 'string' },
        bio: { type: 'string' },
        phone: { type: 'string' },
        email_public: { type: 'string' },
        website: { type: 'string' },
        linkedin: { type: 'string' },
        instagram: { type: 'string' },
        location: { type: 'string' },
        portrait_url: { type: 'string', description: 'Image URL for the right-side VCard portrait' },
        avatar_url: { type: 'string', description: 'Image URL for the top circular profile icon on the public profile page' },
        avatar_position: { type: 'string', description: 'CSS object-position for the top circular avatar crop, e.g. "50% 18%"' },
        badge_label: { type: 'string' },
        accent_color: { type: 'string' },
        walkie_enabled: { type: 'boolean' },
        walkie_status: { type: 'string', enum: ['online', 'busy', 'offline'] },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'upsert_profile_link',
    description:
      'Add or update one of the user’s luxury link pills (position 1 through 10). Automatically fetches YouTube embed ID, social icons, or rich website preview metadata.',
    parameters: {
      type: 'object',
      properties: {
        position: { type: 'number', description: 'Slot 1 to 10' },
        title: { type: 'string', description: 'Custom headline for the link pill' },
        url: { type: 'string', description: 'Target URL (Website, LinkedIn, X, Instagram, TikTok, YouTube, Facebook, Amazon, Stripe checkout, PDF doc, Spotify, affiliate link, etc.)' },
        description: { type: 'string', description: 'Short subtitle shown under the link label' },
        badge_text: { type: 'string', description: 'Use "Primary Platform" for featured top links, or "Connect" / category badge for social links' },
      },
      required: ['position', 'url'],
    },
  },
  {
    type: 'function' as const,
    name: 'replace_all_profile_links',
    description:
      'Replace the entire list of public profile links in one atomic operation (up to 10 links). Use this whenever the user pastes multiple links or asks to update all of their public profile links.',
    parameters: {
      type: 'object',
      properties: {
        links: {
          type: 'array',
          description: 'Ordered list of up to 10 links to publish on the public profile.',
          items: {
            type: 'object',
            properties: {
              url: { type: 'string' },
              title: { type: 'string' },
              description: { type: 'string' },
              badge_text: { type: 'string', description: 'Use "Primary Platform" for primary website/app links or "Connect" for social links' },
            },
            required: ['url'],
          },
        },
      },
      required: ['links'],
    },
  },
  {
    type: 'function' as const,
    name: 'remove_profile_link',
    description: 'Delete a profile link at a specific slot position (1-10).',
    parameters: {
      type: 'object',
      properties: {
        position: { type: 'number', description: 'Slot 1 to 10 to remove' },
      },
      required: ['position'],
    },
  },
  {
    type: 'function' as const,
    name: 'update_smart_funnel',
    description:
      'Toggle ON/OFF or completely customize the user’s native OpenFunnel Smart Quiz Funnel popup shown on their public profile page. Can update enabled flag, trigger_label, trigger_sublabel, and full quiz steps (choice questions, multi-select, form fields, thank-you screen).',
    parameters: {
      type: 'object',
      properties: {
        enabled: { type: 'boolean', description: 'Whether the Smart Quiz Funnel button appears on the public profile' },
        trigger_label: { type: 'string', description: 'Button label on public profile page' },
        trigger_sublabel: { type: 'string', description: 'Short subtext under the button' },
        title: { type: 'string', description: 'Quiz title' },
        steps: {
          type: 'array',
          description: 'Array of OpenFunnel steps. Include choice steps with options [{id,label,icon,badge}], a form step with fields [{id,name,label,type,placeholder,required}], and a success step.',
          items: { type: 'object' },
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'get_workspace_snapshot',
    description: 'Inspect the user’s current VCard, 5 links, Smart Funnel config, Trackify telemetry metrics, and 5-tier affiliate earnings.',
    parameters: { type: 'object', properties: {} },
  },
];

async function executeAgentTool(userId: string, toolName: string, args: Record<string, any>) {
  if (toolName === 'get_workspace_snapshot') {
    const user = db.prepare('SELECT id, email, role, slug, full_name, referral_code, affiliate_balance, affiliate_total_earned FROM users WHERE id = ?').get(userId);
    const vcard = db.prepare('SELECT * FROM vcards WHERE user_id = ?').get(userId);
    const links = db.prepare('SELECT position, title, url, category, badge_text, clicks_count FROM profile_links WHERE user_id = ? ORDER BY position ASC').all(userId);
    const funnel = db.prepare('SELECT enabled, trigger_label, trigger_sublabel, funnel_json FROM smart_funnels WHERE user_id = ?').get(userId) as any;
    const leadsCount = (db.prepare('SELECT COUNT(*) as c FROM funnel_leads WHERE owner_user_id = ?').get(userId) as any)?.c || 0;
    const trackify = getTrackifySummary(userId);
    return {
      user,
      vcard,
      links,
      funnel: funnel ? { ...funnel, funnel_json: JSON.parse(funnel.funnel_json) } : null,
      leadsCount,
      trackifyTotals: trackify.counts,
      totalTrackifyEvents: trackify.totalEvents,
    };
  }

  if (toolName === 'update_vcard') {
    const allowed = [
      'template_id', 'display_name', 'title_line_1', 'title_line_2', 'title_line_3',
      'company', 'tagline', 'bio', 'phone', 'email_public', 'website', 'linkedin',
      'instagram', 'location', 'portrait_url', 'avatar_url', 'avatar_position', 'badge_label', 'accent_color', 'walkie_status',
    ];
    const sets: string[] = [];
    const values: any[] = [];
    for (const k of allowed) {
      if (args[k] !== undefined && args[k] !== null) {
        sets.push(`${k} = ?`);
        values.push(String(args[k]));
      }
    }
    if (typeof args.walkie_enabled === 'boolean') {
      sets.push('walkie_enabled = ?');
      values.push(args.walkie_enabled ? 1 : 0);
    }
    if (sets.length > 0) {
      sets.push("updated_at = datetime('now')");
      values.push(userId);
      db.prepare(`UPDATE vcards SET ${sets.join(', ')} WHERE user_id = ?`).run(...values);
    }
    const updated = db.prepare('SELECT * FROM vcards WHERE user_id = ?').get(userId);
    return { ok: true, updated_fields: Object.keys(args), vcard: updated };
  }

  if (toolName === 'upsert_profile_link') {
    const pos = Math.max(1, Math.min(10, Math.round(Number(args.position) || 1)));
    const preview = await fetchLinkPreview(String(args.url));
    const existing = db
      .prepare('SELECT id FROM profile_links WHERE user_id = ? AND position = ?')
      .get(userId, pos) as { id: string } | undefined;

    const title = args.title || preview.title;
    const description = args.description || preview.description;
    const badge_text = args.badge_text || preview.badge_text;

    if (existing) {
      db.prepare(`
        UPDATE profile_links
        SET title = ?, url = ?, category = ?, description = ?, preview_image = ?,
            favicon_url = ?, domain = ?, youtube_id = ?, badge_text = ?, is_active = 1
        WHERE id = ?
      `).run(
        title, preview.url, preview.category, description, preview.preview_image,
        preview.favicon_url, preview.domain, preview.youtube_id, badge_text, existing.id
      );
    } else {
      db.prepare(`
        INSERT INTO profile_links (id, user_id, position, title, url, category, description, preview_image, favicon_url, domain, youtube_id, badge_text)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        uuidv4(), userId, pos, title, preview.url, preview.category, description,
        preview.preview_image, preview.favicon_url, preview.domain, preview.youtube_id, badge_text
      );
    }
    return { ok: true, position: pos, link: { ...preview, title, description, badge_text } };
  }

  if (toolName === 'replace_all_profile_links') {
    const list = Array.isArray(args.links) ? args.links.slice(0, 10) : [];
    db.prepare('DELETE FROM profile_links WHERE user_id = ?').run(userId);
    const inserted: any[] = [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (!item?.url) continue;
      const preview = await fetchLinkPreview(String(item.url));
      const title = item.title || preview.title;
      const description = item.description || preview.description;
      const badge_text = item.badge_text || (preview.category === 'social' || preview.category === 'youtube' ? 'Connect' : 'Primary Platform');
      db.prepare(`
        INSERT INTO profile_links (id, user_id, position, title, url, category, description, preview_image, favicon_url, domain, youtube_id, badge_text)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        uuidv4(), userId, i + 1, title, preview.url, preview.category, description,
        preview.preview_image, preview.favicon_url, preview.domain, preview.youtube_id, badge_text
      );
      inserted.push({ position: i + 1, title, url: preview.url, category: preview.category, badge_text });
    }
    return { ok: true, count: inserted.length, links: inserted };
  }

  if (toolName === 'remove_profile_link') {
    const pos = Math.max(1, Math.min(10, Math.round(Number(args.position) || 1)));
    db.prepare('DELETE FROM profile_links WHERE user_id = ? AND position = ?').run(userId, pos);
    return { ok: true, removed_position: pos };
  }

  if (toolName === 'update_smart_funnel') {
    const existing = db.prepare('SELECT * FROM smart_funnels WHERE user_id = ?').get(userId) as any;
    const user = db.prepare('SELECT full_name, slug FROM users WHERE id = ?').get(userId) as any;
    const vcard = db.prepare('SELECT company FROM vcards WHERE user_id = ?').get(userId) as any;

    let funnelDoc = existing
      ? JSON.parse(existing.funnel_json)
      : buildDefaultFunnelJson(user?.full_name || 'VIP Member', vcard?.company || '24K Biz Card', user?.slug || 'member');

    const enabled = typeof args.enabled === 'boolean' ? (args.enabled ? 1 : 0) : (existing ? existing.enabled : 1);
    const trigger_label = args.trigger_label ?? existing?.trigger_label ?? 'Private Qualification Quiz';
    const trigger_sublabel = args.trigger_sublabel ?? existing?.trigger_sublabel ?? '60-sec interactive assessment';

    if (args.title) funnelDoc.title = args.title;
    if (Array.isArray(args.steps) && args.steps.length > 0) {
      funnelDoc.steps = args.steps;
    }

    db.prepare(`
      INSERT INTO smart_funnels (user_id, enabled, trigger_label, trigger_sublabel, funnel_json, updated_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(user_id) DO UPDATE SET
        enabled = excluded.enabled,
        trigger_label = excluded.trigger_label,
        trigger_sublabel = excluded.trigger_sublabel,
        funnel_json = excluded.funnel_json,
        updated_at = datetime('now')
    `).run(userId, enabled, trigger_label, trigger_sublabel, JSON.stringify(funnelDoc));

    return { ok: true, enabled: Boolean(enabled), trigger_label, steps_count: funnelDoc.steps.length };
  }

  return { error: `Unknown tool: ${toolName}` };
}

export interface AgentChatResponse {
  reply: string;
  interactionId: string | null;
  model: string;
  toolActions: Array<{ name: string; args: Record<string, any>; result: any }>;
  mutated: boolean;
}

export async function runAntigravityAgentChat(params: {
  userId: string;
  message: string;
  previousInteractionId?: string | null;
  model?: string;
}): Promise<AgentChatResponse> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  const chosenModel = params.model || 'gemini-4-hydrogen';

  const user = db.prepare('SELECT id, email, role, slug, full_name, referral_code FROM users WHERE id = ?').get(params.userId) as any;
  const vcard = db.prepare('SELECT * FROM vcards WHERE user_id = ?').get(params.userId) as any;
  const funnel = db.prepare('SELECT enabled, trigger_label FROM smart_funnels WHERE user_id = ?').get(params.userId) as any;
  const links = db.prepare('SELECT position, title, url, category FROM profile_links WHERE user_id = ? ORDER BY position ASC').all(params.userId);

  const systemInstruction = `You are Antigravity Studio Agent — an exact Gemini Antigravity AI coding & luxury brand concierge embedded natively inside the 24K Biz Card SaaS Dashboard.
You are assisting ${user?.full_name} (${user?.email}, role: ${user?.role}, public profile: /u/${user?.slug}, referral code: ${user?.referral_code}).
Current VCard Template: ${vcard?.template_id} | Name: ${vcard?.display_name} | Company: ${vcard?.company}.
Smart Quiz Funnel Enabled: ${funnel?.enabled ? 'ON' : 'OFF'} (Button: "${funnel?.trigger_label}").
Current Links: ${JSON.stringify(links)}.

Capabilities & Directives:
- Whenever the user asks to edit their VCard (name, titles, company, phone, website, bio, tagline, template, walkie-talkie status), manage or bulk-replace their public profile links (up to 10 links — Websites, LinkedIn, X/Twitter, Instagram, TikTok, YouTube videos or channels, Facebook, Amazon, Stripe checkout, PDF docs, affiliate links), or edit/rewrite/toggle their OpenFunnel Smart Quiz Funnel, ALWAYS call the corresponding tool immediately so changes persist live in the database and refresh the live preview!
- When the user pastes multiple URLs or says "update all of my links to ...", use replace_all_profile_links in one clean call (normalizing x.com/@handle to x.com/handle so every link works!).
- The 10 available luxury color templates are:
  1. obsidian-24k (24K Obsidian Executive — exact signature matte black & gold card)
  2. champagne-atelier (Champagne Silk Atelier — warm pearl ivory & 24K gold)
  3. royal-emerald (Sovereign Emerald Vault — deep emerald-obsidian & liquid gold)
  4. crimson-monarch (Monarch Noir & Crimson — velvet onyx, ruby glow & rose gold)
  5. titanium-glass (Platinum Frosted Prism — frosted metallic silver & obsidian glass)
  6. sapphire-sovereign (Midnight Sapphire Sovereign — deep royal cobalt & 24K gold)
  7. amethyst-royale (Imperial Amethyst Velvet — regal plum obsidian & champagne gold)
  8. rosegold-blush (Rose Gold Silk Couture — luminous blush rose gold satin)
  9. bronze-imperial (Burnished Copper & Obsidian — smoked espresso bronze & amber)
  10. arctic-pearl (Arctic Frost & White Gold — glacier pearl ceramic & platinum)
- Keep replies crisp, executive, and actionable. Confirm exact changes made after calling tools.`;

  const toolActions: Array<{ name: string; args: Record<string, any>; result: any }> = [];
  let mutated = false;

  if (!apiKey) {
    return {
      reply: 'Gemini API key is not configured on the server `.env`. Please set `GEMINI_API_KEY` to activate live Antigravity Studio AI.',
      interactionId: null,
      model: chosenModel,
      toolActions,
      mutated,
    };
  }

  const ai = new GoogleGenAI({ apiKey });

  try {
    let response: any = await ai.interactions.create({
      model: chosenModel,
      system_instruction: systemInstruction,
      input: params.message,
      ...(params.previousInteractionId ? { previous_interaction_id: params.previousInteractionId } : {}),
      tools: AGENT_TOOLS as any,
    });

    // Multi-step tool execution loop (up to 5 rounds)
    for (let round = 0; round < 5; round++) {
      const steps = Array.isArray(response.steps) ? response.steps : [];
      const fnCalls = steps.filter((s: any) => s.type === 'function_call');
      if (fnCalls.length === 0) break;

      const resultsInput: any[] = [];
      for (const call of fnCalls) {
        const callArgs = call.arguments || {};
        const result = await executeAgentTool(params.userId, call.name, callArgs);
        toolActions.push({ name: call.name, args: callArgs, result });
        if (call.name !== 'get_workspace_snapshot') {
          mutated = true;
        }
        resultsInput.push({
          type: 'function_result',
          name: call.name,
          call_id: call.id,
          result: JSON.stringify(result),
        });
      }

      response = await ai.interactions.create({
        model: chosenModel,
        system_instruction: systemInstruction,
        previous_interaction_id: response.id,
        input: resultsInput,
        tools: AGENT_TOOLS as any,
      });
    }

    const replyText =
      response.output_text ||
      (Array.isArray(response.steps)
        ? response.steps
            .filter((s: any) => s.type === 'model_output')
            .flatMap((s: any) => s.content || [])
            .filter((c: any) => c.type === 'text')
            .map((c: any) => c.text)
            .join('\n')
        : '') ||
      'Changes applied to your 24K Studio workspace.';

    return {
      reply: replyText,
      interactionId: response.id || null,
      model: chosenModel,
      toolActions,
      mutated,
    };
  } catch (err: any) {
    // Fallback to gemini-3.5-flash-lite if selected model is unavailable on the key tier
    if (chosenModel !== 'gemini-3.5-flash-lite' && !params.previousInteractionId) {
      return runAntigravityAgentChat({
        ...params,
        model: 'gemini-3.5-flash-lite',
        previousInteractionId: null,
      });
    }
    throw err;
  }
}
