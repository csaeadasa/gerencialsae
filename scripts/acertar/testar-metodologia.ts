// Testes do motor da metodologia (src/modules/acertar/lib/metodologia.ts) contra os exemplos do Guia.
//   npm run acertar:testar
import assert from 'node:assert/strict'
import * as M from '../../src/modules/acertar/lib/metodologia.js'

let ok = 0
const t = (nome: string, fn: () => void) => {
  fn()
  ok++
  console.log('✓', nome)
}

t('Etapa 3: média ponderada NI 0% · PI 50% · IM 100% (ex.: IM, NI, PI, PI → 50%, como na Figura 10)', () => {
  assert.equal(M.percentualConfianca(['IM', 'NI', 'PI', 'PI']).percentual, 50)
})
t('N/A fica fora da média; pendente conta como pendente', () => {
  const r = M.percentualConfianca(['IM', 'NA', 'PI', null])
  assert.equal(r.percentual, 75)
  assert.equal(r.naoAplicaveis, 1)
  assert.equal(r.pendentes, 1)
})
t('Figura 11: faixas de confiança', () => {
  assert.equal(M.nivelConfianca(75.01), 3)
  assert.equal(M.nivelConfianca(75), 2)
  assert.equal(M.nivelConfianca(50), 2)
  assert.equal(M.nivelConfianca(49.99), 1)
  assert.equal(M.nivelConfianca(null), null)
})
t('Tabela 11: ES005 declarado 117.816, recalculado 121.350 → 3%', () => {
  assert.equal(Math.round(M.desvioPercentual(117816, 121350)!), 3)
})
t('Figura 12: faixas de exatidão', () => {
  assert.equal(M.nivelExatidao(0), 3)
  assert.equal(M.nivelExatidao(2), 3)
  assert.equal(M.nivelExatidao(2.01), 2)
  assert.equal(M.nivelExatidao(5), 2)
  assert.equal(M.nivelExatidao(5.01), 1)
  assert.equal(M.nivelExatidao(7, { altoMax: 5, medioMax: 10 }), 2)
})
t('Figura 14: exemplo do Guia (benchmark 2 mi, AC 2, população 1 mi) → 23', () => {
  const r = M.amostraSubstantiva(2_000_000, 1_000_000, 2)!
  assert.equal(r.reducao, 3)
  assert.equal(r.materialidade, 60_000)
  assert.equal(Math.round(r.multiplo), 17)
  assert.equal(r.multiploTabela, 15)
  assert.equal(r.amostra, 23)
  assert.equal(M.amostraSubstantiva(2_000_000, 1_000_000, 2, true)!.amostra, 46)
  assert.equal(M.amostraSubstantiva(1, 1, 1), null)
  assert.equal(M.amostraSubstantiva(100, 1000, 3)!.amostra, 75) // múltiplo 250 → 200x ou mais
})
t('Tabela 10: amostras dos testes de controle', () => {
  assert.equal(M.amostraControle('Várias vezes ao dia'), 45)
  assert.equal(M.amostraControle('Mensal'), 3)
  assert.equal(M.amostraControle('Mensal', true), 6)
})
t('Figura 16: matriz de certificação', () => {
  assert.equal(M.notaCertificacao(1, 3), 1)
  assert.equal(M.notaCertificacao(2, null), 2)
  assert.equal(M.notaCertificacao(2, 1), 2)
  assert.equal(M.notaCertificacao(3, 1), 3)
  assert.equal(M.notaCertificacao(2, 2), 4)
  assert.equal(M.notaCertificacao(3, 2), 5)
  assert.equal(M.notaCertificacao(2, 3), 6)
  assert.equal(M.notaCertificacao(3, 3), 7)
  assert.equal(M.notaCertificacao(null, 3), null)
  assert.equal(M.notaCertificacao(3, 3, 'TRANSICAO_SINISA'), 3)
})
t('Etapa 4: sequência de testes', () => {
  assert.equal(M.exatidaoDosTestes([{ executado: false, desvio: null }]).nivel, 1)
  assert.equal(M.exatidaoDosTestes([{ executado: true, desvio: 6 }, { executado: true, desvio: 0.5 }]).nivel, 1)
  assert.equal(M.exatidaoDosTestes([{ executado: true, desvio: 4 }, { executado: true, desvio: 1 }]).nivel, 3)
  assert.equal(M.exatidaoDosTestes([]).nivel, null)
})
t('CTs do auditor independente (lista do Guia)', () => {
  assert.equal(M.CTS_AUDITOR_INDEPENDENTE.length, 8 + 24 + 36 + 2)
  assert.ok(M.CTS_AUDITOR_INDEPENDENTE.includes('CT076'))
  assert.ok(!M.CTS_AUDITOR_INDEPENDENTE.includes('CT035'))
  assert.ok(!M.CTS_AUDITOR_INDEPENDENTE.includes('CT009'))
})
t('Consolidação: transição, confiança baixa, N/A, informada', () => {
  const base = { percentualInformado: null, acInformado: null, testes: [], aeInformado: null, faixas: M.FAIXAS_EXATIDAO_PADRAO }
  assert.equal(M.avaliarInformacao({ ...base, controles: ['IM', 'IM', 'PI'], metodologia: 'TRANSICAO_SINISA' }).nota, 3)
  const baixa = M.avaliarInformacao({ ...base, controles: ['NI', 'PI', 'NI'], aeInformado: 3, metodologia: 'SNIS' })
  assert.equal(baixa.ac, 1)
  assert.equal(baixa.ae, null)
  assert.equal(baixa.nota, 1)
  assert.equal(M.avaliarInformacao({ ...base, controles: ['NA', 'NA'], metodologia: 'SNIS' }).situacaoConfianca, 'NAO_APLICAVEL')
  const inf = M.avaliarInformacao({ ...base, controles: [], percentualInformado: 83, aeInformado: 3, metodologia: 'SNIS' })
  assert.equal(inf.nota, 7)
  assert.equal(inf.situacaoConfianca, 'INFORMADA')
  const ae = M.avaliarInformacao({ ...base, controles: ['IM'], testes: [{ executado: true, desvio: 3 }], aeInformado: 1, metodologia: 'SNIS' })
  assert.equal(ae.ae, 2)
  assert.equal(ae.nota, 5)
})
console.log(`\n${ok} grupos de testes passaram`)
