import type { ExactTemplateSet } from '@/types/clinical'

export const exactTemplates: Record<string, Record<string, ExactTemplateSet>> = {
  cesariana: {
    '1dpo': {
      evolutionExact: `Evolução: 1° dia PSAC (parto simples artificial por cesárea)
Puerpera no 1º dia pós-parto simples artificial por cesárea (PSAC) sem complicações.
Evolui clinicamente estável em leito de enfermaria, sem queixas no momento.
Diurese presente sem alterações.
Dejeções ausentes, referindo flatos.
Sono e apetite preservados.
Ao exame físico:
Bom estado geral, lúcida, orientada, corada, hidratada, ventilando confortavelmente em ar ambiente.
Mamas flácidas, simétricas, descarga papilar presente bilateralmente.
AR: MVBD sem RA
ACV: BRNF em 2T S/S
ABD: Abdome flácido, timpânico, pouco doloroso a palpação, sem sinais de IP. Ferida operatória limpa e seca. Útero tônico.
AGU: Lóquios fisiológicos.
Extremidades perfundidas, sem edemas.

HD: 1ºDPO DE PSAC

CD: Alojamento conjunto
- Oriento A.M.E;
- Deambulação precoce
- Segue sob supervisão da equipe para cuidados puerperais.`,
      evolutionUntilBeforeHD: `Puerpera no 1º dia pós-parto simples artificial por cesárea (PSAC) sem complicações.
Evolui clinicamente estável em leito de enfermaria, sem queixas no momento.
Diurese presente sem alterações.
Dejeções ausentes, referindo flatos.
Sono e apetite preservados.
Ao exame físico:
Bom estado geral, lúcida, orientada, corada, hidratada, ventilando confortavelmente em ar ambiente.
Mamas flácidas, simétricas, descarga papilar presente bilateralmente.
AR: MVBD sem RA
ACV: BRNF em 2T S/S
ABD: Abdome flácido, timpânico, pouco doloroso a palpação, sem sinais de IP. Ferida operatória limpa e seca. Útero tônico.
AGU: Lóquios fisiológicos.
Extremidades perfundidas, sem edemas.`,
      conductExact: `HD: 1ºDPO DE PSAC

CD: Alojamento conjunto
- Oriento A.M.E;
- Deambulação precoce
- Segue sob supervisão da equipe para cuidados puerperais.`,
      inpatientPrescriptionExact: `1) DADOS VITAIS + CUIDADOS GERAIS

2) DIETA LIVRE

3) DIPIRONA 500MG/ML 2 ML AMP - 1 GRAMA - EV - SN 6/6 HORAS

4) CETOPROFENO EV 100 MG FRA - 100 MG - EV - 12/12 HORAS

5) SORO FISIOLOGICO 0,9% 500ML FA - 500ML - EV - 8/8 HORAS

6) METOCLOPRAMIDA 10 MG 2ML AMP - 10MG - EV - SN 8/8 HORAS

7) SIMETICONA 40 MG CPR - 40 MG - VO - 8/8 HORAS

8) SULFATO FERROSO 40 MG CPR - 40 MG - VO - UMA VEZ POR DIA

9) TRAMADOL (50MG/ML) 100MG 2ML AMP - 100MG - EV - SN 8/8 HORAS`,
    },
    '2dpo': {
      evolutionExact: `Evolução: 2° dia PSAC (parto simples artificial por cesárea)
Puerpera no 2º dia pós-parto simples artificial por cesárea (PSAC) sem complicações.
Evolui clinicamente estável em leito de enfermaria, sem queixas no momento.
Diurese presente sem alterações.
Dejeções ausentes, referindo flatos.
Sono e apetite preservados.
Ao exame físico:
Bom estado geral, lúcida, orientada, corada, hidratada, ventilando confortavelmente em ar ambiente.
Mamas flácidas, simétricas, descarga papilar presente bilateralmente.
AR: MVBD sem RA
ACV: BRNF em 2T S/S
ABD: Abdome flácido, timpânico, pouco doloroso a palpação, sem sinais de IP. Ferida operatória limpa e seca. Útero tônico.
AGU: Lóquios fisiológicos.
Extremidades perfundidas, sem edemas.

HD: 2ºDPO DE PSAC

CD: Alta hospitalar com receita, atestado e orientações.`,
      evolutionUntilBeforeHD: `Puerpera no 2º dia pós-parto simples artificial por cesárea (PSAC) sem complicações.
Evolui clinicamente estável em leito de enfermaria, sem queixas no momento.
Diurese presente sem alterações.
Dejeções ausentes, referindo flatos.
Sono e apetite preservados.
Ao exame físico:
Bom estado geral, lúcida, orientada, corada, hidratada, ventilando confortavelmente em ar ambiente.
Mamas flácidas, simétricas, descarga papilar presente bilateralmente.
AR: MVBD sem RA
ACV: BRNF em 2T S/S
ABD: Abdome flácido, timpânico, pouco doloroso a palpação, sem sinais de IP. Ferida operatória limpa e seca. Útero tônico.
AGU: Lóquios fisiológicos.
Extremidades perfundidas, sem edemas.`,
      conductExact: `HD: 2ºDPO DE PSAC

CD: Alta hospitalar com receita, atestado e orientações.`,
      dischargeReportFooterExact: `1. Alta hospitalar

2. Abstinência sexual por 42 dias. Fazer uso das medicações prescritas. Retirar os pontos com 15 dias no PSF onde deverá realizar revisão da cirurgia com o médico da família. Retornar a esta unidade se febre, saída de secreção purulenta pela ferida operatória ou via vaginal, ou diante de qualquer outra intercorrência associada à cirurgia. Não há restrições alimentares devido o procedimento.`,
      dischargePrescriptionExact: `R//

1. Dipirona 01g _________________________________________ 01 cx
Uso: Tomar 01 comprimido via oral, de 06/06 horas, se dor ou febre.

2. Sulfato ferroso 40mg _____________________________________ Contínuo
Uso: Tomar 01 comprimido via oral, 30 minutos antes do almoço, por 06 meses.

3. Luftal __________________________________________________ 01 cx
Uso: Tomar 01 comprimido via oral, de 08/08 horas, se gases.

4. Cetoprofeno 100mg ________________________________________ 01 cx
Uso: Tomar 01 comprimido via oral, de 12/12 horas por 05 dias.

Orientações

• Se fissura mamaria, usar o MILLAR pomada. Não interfere na amamentação.
• Em caso de febre, dor abdominal, secreção saindo pela ferida operatória e/ou sangramento vaginal intenso, procurar a Unidade imediatamente.
• Manter acompanhamento do puerpério na Unidade Básica de Saúde do município de origem.

_____________________________________________
CARIMBO E ASSINATURA/ CRM`,
      certificateExact: `ATESTADO MÉDICO

Atesto que a segurada, __________________________________________ portadora
do registro geral _________________________, deverá afastar-se das suas atividades
laborais por um período de 120 dias a partir desta data ________________, EM
CONFORMIDADE COM O QUE DISPÕE O ARTIGO 7 INCISO 18 DA
CONSTITUIÇÃO FEDERAL E ARTIGO 91 DO DECRETO 2171 DE 05/03/1997 DA RBPS.

_____________________________________________
CARIMBO E ASSINATURA/ CRM`,
      inpatientPrescriptionExact: `1) DADOS VITAIS + CUIDADOS GERAIS

2) DIETA LIVRE

3) DIPIRONA 500MG/ML 2 ML AMP - 1 GRAMA - EV - SN 6/6 HORAS

4) CETOPROFENO EV 100 MG FRA - 100 MG - EV - 12/12 HORAS

5) SORO FISIOLOGICO 0,9% 500ML FA - 500ML - EV - 8/8 HORAS

6) METOCLOPRAMIDA 10 MG 2ML AMP - 10MG - EV - SN 8/8 HORAS

7) SIMETICONA 40 MG CPR - 40 MG - VO - 8/8 HORAS

8) SULFATO FERROSO 40 MG CPR - 40 MG - VO - UMA VEZ POR DIA

9) TRAMADOL (50MG/ML) 100MG 2ML AMP - 100MG - EV - SN 8/8 HORAS`,
    },
  },
  parto_normal: {
    pos_imediato: {
      evolutionExact: `Evolução de Pós-imediato de parto simples natural em vértice
Paciente em posição ginecológica, em período expulsivo, realizado assepsia e antissepsia. Ao exame físico: TV 10cm; BCF 138bpm. Realizado desprendimento do polo cefálico sem dificuldade; desprendimento de espáduas sem dificuldade. Retirada de concepto, cefálico, ativo e reativo; clampeamento do cordão após parada de pulsação umbilical; RN entregue aos cuidados do pediatra. Realizada profilaxia de HPP com 10ui de ocitocina intramuscular; delivramento placentário, com placenta integra. Realizada revisão do canal de parto, com laceração grau II, realizado sutura. Hemostasia controlada. Útero tônico; loquiação fisiológica.

HD: Pós-imediato de PSNV

CD: Alojamento conjunto
- Oriento A.M.E;
- Deambulação precoce
- Segue sob supervisão da equipe para cuidados puerperais.`,
      evolutionUntilBeforeHD: `Paciente em posição ginecológica, em período expulsivo, realizado assepsia e antissepsia. Ao exame físico: TV 10cm; BCF 138bpm. Realizado desprendimento do polo cefálico sem dificuldade; desprendimento de espáduas sem dificuldade. Retirada de concepto, cefálico, ativo e reativo; clampeamento do cordão após parada de pulsação umbilical; RN entregue aos cuidados do pediatra. Realizada profilaxia de HPP com 10ui de ocitocina intramuscular; delivramento placentário, com placenta integra. Realizada revisão do canal de parto, com laceração grau II, realizado sutura. Hemostasia controlada. Útero tônico; loquiação fisiológica.`,
      conductExact: `HD: Pós-imediato de PSNV

CD: Alojamento conjunto
- Oriento A.M.E;
- Deambulação precoce
- Segue sob supervisão da equipe para cuidados puerperais.`,
      inpatientPrescriptionExact: `1) DADOS VITAIS + CUIDADOS GERAIS

2) DIETA LIVRE

3) DIPIRONA 500MG/ML 2 ML AMP - 1 GRAMA - EV - SN 6/6 HORAS

5) SORO FISIOLOGICO 0,9% 500ML FA - 500ML - EV - 8/8 HORAS

7) SIMETICONA 40 MG CPR - 40 MG - VO - 8/8 HORAS

8) SULFATO FERROSO 40 MG CPR - 40 MG - VO - UMA VEZ POR DIA`,
    },
    '1dpo': {
      evolutionExact: `EVOLUÇÃO: 1º dia PSNV (parto simples natural em vértice)
Puérpera no 1º dia pós-parto simples natural em vértice (PSNV) sem complicações.
Evolui clinicamente estável em leito de enfermaria, sem queixas no momento.
Diurese presente sem alterações.
Dejeções ausentes, referindo flatos.
Sono e apetite preservados.
Ao exame físico:
Bom estado geral, lúcida, orientada, corada, hidratada, ventilando confortavelmente em ar ambiente.
Mamas flácidas, simétricas, descarga papilar presente bilateralmente.
AR: MVBD sem RA
ACV: BRNF em 2T S/S
ABD: Abdome flácido, timpânico, pouco doloroso a palpação, sem sinais de IP. Útero tônico
AGU: Lóquios fisiológicos.
Extremidades perfundidas, sem edemas.

HD: 1º DIA PÓS PSNV

CD: Alta hospitalar com receita, atestado e orientações.`,
      evolutionUntilBeforeHD: `Puérpera no 1º dia pós-parto simples natural em vértice (PSNV) sem complicações.
Evolui clinicamente estável em leito de enfermaria, sem queixas no momento.
Diurese presente sem alterações.
Dejeções ausentes, referindo flatos.
Sono e apetite preservados.
Ao exame físico:
Bom estado geral, lúcida, orientada, corada, hidratada, ventilando confortavelmente em ar ambiente.
Mamas flácidas, simétricas, descarga papilar presente bilateralmente.
AR: MVBD sem RA
ACV: BRNF em 2T S/S
ABD: Abdome flácido, timpânico, pouco doloroso a palpação, sem sinais de IP. Útero tônico
AGU: Lóquios fisiológicos.
Extremidades perfundidas, sem edemas.`,
      conductExact: `HD: 1º DIA PÓS PSNV

CD: Alta hospitalar com receita, atestado e orientações.`,
      dischargeReportFooterExact: `1. Alta hospitalar

2. Abstinência sexual por 42 dias. Revisão do parto em 15 dias na UBS/PSF. Retornar se febre, secreção purulenta via vaginal, dor abdominal ou sangramento intenso. Se fissura mamária, usar MILLAR pomada. Manter acompanhamento do puerpério na UBS.`,
      dischargePrescriptionExact: `R//

1. Sulfato ferroso 40mg _____________________________________ Contínuo
Uso: Tomar 01 comprimido via oral, 30 minutos antes do almoço, por 03 meses.

2. Dipirona 01g _________________________________________ 01 cx
Uso: Tomar 01 comprimido via oral, de 06/06 horas, se dor ou febre.

Orientações

• Se fissura mamaria, usar o MILLAR pomada.
• Retornar se febre, secreção purulenta via vaginal, dor abdominal ou sangramento intenso.
• Manter acompanhamento do puerpério na Unidade Básica de Saúde do município de origem.

_____________________________________________
CARIMBO E ASSINATURA/ CRM`,
      certificateExact: `ATESTADO MÉDICO

Atesto que a segurada, __________________________________________ portadora
do registro geral _________________________, deverá afastar-se das suas atividades
laborais por um período de 120 dias a partir desta data ________________.

_____________________________________________
CARIMBO E ASSINATURA/ CRM`,
      inpatientPrescriptionExact: `1) DADOS VITAIS + CUIDADOS GERAIS

2) DIETA LIVRE

3) DIPIRONA 500MG/ML 2 ML AMP - 1 GRAMA - EV - SN 6/6 HORAS

5) SORO FISIOLOGICO 0,9% 500ML FA - 500ML - EV - 8/8 HORAS

7) SIMETICONA 40 MG CPR - 40 MG - VO - 8/8 HORAS

8) SULFATO FERROSO 40 MG CPR - 40 MG - VO - UMA VEZ POR DIA`,
    },
  },
  curetagem: {
    '1dpo': {
      evolutionExact: `Evolução pós-curetagem
Paciente no 1º dia pós-curetagem uterina, sem complicações.
Evolui clinicamente estável em leito de enfermaria, sem queixas no momento.
Diurese presente sem alterações.
Dejeções ausentes, referindo flatos.
Sono e apetite preservados.
Ao exame físico:
Bom estado geral, lúcida, orientada, corada, hidratada, ventilando confortavelmente em ar ambiente.
Mamas flácidas.
AR: MVBD sem RA
ACV: BRNF em 2T S/S
Abdome flácido, timpânico, pouco doloroso a palpação sem sinais de IP.
AGU: sangramento discreto
Extremidades perfundidas, sem edemas.

HD: 1º PDO de curetagem uterina

CD: Alta hospitalar com receita, atestado e orientações.`,
      evolutionUntilBeforeHD: `Paciente no 1º dia pós-curetagem uterina, sem complicações.
Evolui clinicamente estável em leito de enfermaria, sem queixas no momento.
Diurese presente sem alterações.
Dejeções ausentes, referindo flatos.
Sono e apetite preservados.
Ao exame físico:
Bom estado geral, lúcida, orientada, corada, hidratada, ventilando confortavelmente em ar ambiente.
Mamas flácidas.
AR: MVBD sem RA
ACV: BRNF em 2T S/S
Abdome flácido, timpânico, pouco doloroso a palpação sem sinais de IP.
AGU: sangramento discreto
Extremidades perfundidas, sem edemas.`,
      conductExact: `HD: 1º PDO de curetagem uterina

CD: Alta hospitalar com receita, atestado e orientações.`,
      dischargeReportFooterExact: `1. Alta hospitalar

2. Abstinência sexual por 30 dias. Acompanhamento na UBS/PSF. Retornar se febre, dor abdominal, secreção vaginal com odor fétido ou sangramento intenso.`,
      dischargePrescriptionExact: `R//

1. Sulfato ferroso 40mg _____________________________________ Contínuo
Uso: Tomar 01 comprimido via oral, 30 minutos antes do almoço, por 03 meses.

2. Tropinal ________________________________________________ 01 cx
Uso: Tomar via oral, de 08/08 horas, se dor.

3. Crevagin ou Amplogin creme vaginal ________________________ 01 tubo
Uso: Aplicar 1x ao dia por 07 dias.

_____________________________________________
CARIMBO E ASSINATURA/ CRM`,
      inpatientPrescriptionExact: `1) DADOS VITAIS + CUIDADOS GERAIS

2) DIETA LIVRE`,
    },
  },
}
