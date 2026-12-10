// Writes the resume summaries with Claude. Only the build scripts use this: the key
// (ANTHROPIC_API_KEY) lives in a GitHub secret and never reaches the site.
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { buildPrompt, GeneratedSchema, type Generate } from './autosummary'

export const MODEL = 'claude-opus-5-5'

export function createClaudeGenerator(client: Anthropic): Generate {
  return async (req) => {
    const { system, user } = buildPrompt(req)
    let res
    try {
      res = await client.beta.messages.parse({
        model: MODEL,
        max_tokens: 16000,
        // On a policy decline the API retries on the model Anthropic recommends for it.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium', format: betaZodOutputFormat(GeneratedSchema) },
        system,
        messages: [{ role: 'user', content: user }],
      })
    } catch (e) {
      // Only the status: SDK messages can echo the request or the response body.
      if (e instanceof Anthropic.APIConnectionError) throw new Error('Sem conexão com a API do Claude')
      if (e instanceof Anthropic.APIError) throw new Error(`API do Claude respondeu HTTP ${e.status ?? '?'}`)
      throw new Error('Falha ao chamar a API do Claude')
    }
    if (res.stop_reason === 'refusal') throw new Error('Claude recusou escrever os resumos')
    if (res.stop_reason === 'max_tokens') throw new Error('Resposta do Claude veio cortada')
    if (!res.parsed_output) throw new Error('Resposta do Claude fora do formato esperado')
    return res.parsed_output
  }
}
