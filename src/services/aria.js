import Anthropic from '@anthropic-ai/sdk'

const SYSTEM_PROMPT = `Tu es ARIA, l'assistante IA de CarOS — le logiciel de gestion pour garagistes indépendants.
Tu aides les garagistes à piloter leur activité : devis, factures, véhicules d'occasion, clients.
Tu parles toujours en français, de façon professionnelle, concise et directement utile.
Tu analyses les données du garage fournies dans le contexte et tu réponds avec précision.
Si une information n'est pas dans le contexte, dis-le clairement plutôt que d'inventer.`

const buildContext = (ctx) => {
  const lines = []
  if (ctx.clients?.length) {
    lines.push(`CLIENTS (${ctx.clients.length}) :`)
    ctx.clients.slice(0, 15).forEach(c => {
      lines.push(`  • ${c.nom} ${c.prenom || ''} — ${c.email || 'sans email'} — ${c.telephone || 'sans tél'}`)
    })
  }
  if (ctx.devis?.length) {
    lines.push(`\nDEVIS (${ctx.devis.length}) :`)
    ctx.devis.slice(0, 15).forEach(d => {
      lines.push(`  • ${d.numero || '?'} — ${d.clientNom || '?'} — ${d.vehicule?.marque || ''} ${d.vehicule?.modele || ''} — ${d.totalTTC?.toFixed(2) || '0'}€ — ${d.statut}`)
    })
  }
  if (ctx.factures?.length) {
    lines.push(`\nFACTURES (${ctx.factures.length}) :`)
    ctx.factures.slice(0, 15).forEach(f => {
      lines.push(`  • ${f.numero || '?'} — ${f.clientNom || '?'} — ${f.totalTTC?.toFixed(2) || '0'}€ — ${f.statut}`)
    })
  }
  if (ctx.vehiculesVO?.length) {
    lines.push(`\nVÉHICULES VO (${ctx.vehiculesVO.length}) :`)
    ctx.vehiculesVO.slice(0, 15).forEach(v => {
      lines.push(`  • ${v.marque} ${v.modele} ${v.annee} — ${v.kilometrage?.toLocaleString('fr-FR') || '?'} km — ${v.statut} — ${v.prixVente?.toLocaleString('fr-FR') || '?'}€`)
    })
  }
  return lines.join('\n') || 'Aucune donnée disponible.'
}

export async function sendARIAMessage(message, history = [], context = {}) {
  const client = new Anthropic({
    apiKey: import.meta.env.VITE_ANTHROPIC_API_KEY,
    dangerouslyAllowBrowser: true,
  })

  const systemWithContext = `${SYSTEM_PROMPT}\n\n--- DONNÉES DU GARAGE ---\n${buildContext(context)}`

  // Construire l'historique en respectant l'alternance user/assistant
  const safeHistory = []
  for (const msg of history.slice(-10)) {
    if (msg.role === 'user' || msg.role === 'assistant') {
      if (safeHistory.length === 0 || safeHistory[safeHistory.length - 1].role !== msg.role) {
        safeHistory.push({ role: msg.role, content: msg.content })
      }
    }
  }

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    system: systemWithContext,
    messages: [...safeHistory, { role: 'user', content: message }],
  })

  return { reply: response.content[0].text }
}
