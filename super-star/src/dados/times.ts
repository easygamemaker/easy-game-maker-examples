/** Os 104 times: 48 países, 36 clubes europeus e 20 brasileiros, estes conhecidos pela cidade e pela cor. */
import type { Origem } from './nomes.ts';
export type Liga = 'brasil' | 'europa' | 'nacoes';
/** nome | sigla | camisa | detalhe | calção | meião | força (0 a 100) | origem dos nomes | origem dos estrangeiros */
const ler = (liga: Liga, texto: string): Ficha[] => texto.trim().split('\n').map((l) => { const [nome, sigla, camisa, detalhe, calcao, meiao, forca, origem, outra] = l.split('|').map((x) => x.trim()) as [string, string, string, string, string, string, string, Origem, Origem | undefined]; return { id: `${liga}-${sigla.toLowerCase()}`, liga, nome, sigla, camisa: `#${camisa}`, detalhe: `#${detalhe}`, calcao: `#${calcao}`, meiao: `#${meiao}`, forca: Number(forca) / 100, origem, outra: outra ?? origem }; });
export interface Ficha { id: string; liga: Liga; nome: string; sigla: string; camisa: string; detalhe: string; calcao: string; meiao: string; forca: number; origem: Origem; outra: Origem }

const BRASIL = ler('brasil', `
Rio Rubro-Negro|RRN|c4161c|17171a|f4f4f0|c4161c|84|br|es
São Paulo Alviverde|SPV|0c6b3f|ffffff|f4f4f0|0c6b3f|83|br|es
Belo Horizonte Celeste|BHC|1f4fa8|ffffff|f4f4f0|1f4fa8|80|br|es
Rio Tricolor|RTR|7a1f3a|f4f4f0|f4f4f0|14663f|78|br|es
São Paulo Tricolor|SPT|f3f3ee|d01f26|f3f3ee|f3f3ee|77|br|es
São Paulo Alvinegro|SPA|f3f3ee|17171a|17171a|f3f3ee|77|br|es
Belo Horizonte Alvinegro|BHA|1b1b1f|f4f4f0|1b1b1f|f4f4f0|77|br|es
Salvador Tricolor|SAT|f3f3ee|1f57b5|1f57b5|d01f26|77|br|es
Porto Alegre Tricolor|PAT|2f8fd0|17171a|17171a|f4f4f0|76|br|es
Santos Alvinegro|SAA|f3f3ee|17171a|f3f3ee|f3f3ee|75|br|es
Rio Alvinegro|RAN|17171a|f4f4f0|17171a|17171a|75|br|es
Mirassol Amarelo|MIR|f5cf1d|0f7a43|0f7a43|f5cf1d|75|br|es
Bragança Alvirrubro|BRA|f3f3ee|d01f26|d01f26|f3f3ee|75|br|es
Curitiba Rubro-Negro|CRN|b51a22|17171a|17171a|b51a22|74|br|es
Fortaleza Tricolor|FOT|1b4ea3|d01f26|f4f4f0|1b4ea3|74|br|es
Curitiba Alviverde|CUV|f3f3ee|0f7a43|17171a|f3f3ee|72|br|es
Salvador Rubro-Negro|SRN|d01f26|17171a|17171a|d01f26|72|br|es
Caxias Alviverde|CAX|0f7a43|f4f4f0|f4f4f0|0f7a43|71|br|es
Novo Horizonte Aurinegro|NOV|f2c21a|17171a|17171a|f2c21a|71|br|es
Goiânia Vermelho|GOI|cf2027|f4f4f0|f4f4f0|cf2027|70|br|es`);

const EUROPA = ler('europa', `
Paris Azul|PAR|173a78|d01f26|173a78|173a78|88|fr|oa
Munique Vermelho|MUN|cc1f2d|f4f4f0|cc1f2d|cc1f2d|87|de|fr
Londres Vermelho|LON|d2202c|f4f4f0|f4f4f0|d2202c|87|en|br
Barcelona Azul-Grená|BAR|8c1d3f|1d3f8f|1d3f8f|1d3f8f|87|es|br
Madri Branco|MAB|f5f5f1|caa24a|f5f5f1|f5f5f1|87|es|fr
Liverpool Vermelho|LIV|c0192b|f3e3b0|c0192b|c0192b|86|en|nl
Manchester Celeste|MAC|79b7e3|ffffff|f4f4f0|79b7e3|86|en|pt
Milão Azul|MIL|1a4aa5|17171a|17171a|17171a|84|it|es
Madri Alvirrubro|MAV|d0252f|f4f4f0|1e3f8c|d0252f|83|es|fr
Manchester Vermelho|MAR|c9202b|f4f4f0|f4f4f0|17171a|82|en|br
Dortmund Aurinegro|DOR|f6d51f|17171a|17171a|f6d51f|82|de|en
Nápoles Celeste|NAP|2e9bd8|ffffff|f4f4f0|2e9bd8|82|it|nl
Birmingham Grená|BIR|7b2444|93c5e8|f4f4f0|93c5e8|81|en|fr
Lisboa Alviverde|LIS|0f8049|f4f4f0|17171a|0f8049|81|pt|no
Leipzig Alvirrubro|LEI|f5f5f1|d6243a|d6243a|f5f5f1|80|de|fr
Porto Azul|POR|1f56b3|f4f4f0|1f56b3|f4f4f0|80|pt|es
Roma Grená|ROM|8e1f2f|f0a828|8e1f2f|8e1f2f|80|it|es
Stuttgart Branco|STU|f5f5f1|d0242c|f5f5f1|f5f5f1|79|de|fr
Eindhoven Alvirrubro|EIN|d8262f|f4f4f0|f4f4f0|f4f4f0|79|nl|no
Villarreal Amarelo|VIL|f7e02c|1c3f8a|f7e02c|f7e02c|79|es|oa
Istambul Vermelho|ISV|a8213a|f3a71e|a8213a|a8213a|79|tr|br
Sevilha Alviverde|SEV|10854a|f4f4f0|f4f4f0|10854a|78|es|br
Lille Vermelho|LIL|d3252f|1c2a5e|1c2a5e|d3252f|78|fr|oa
Istambul Aurianil|ISA|1b2f66|f6d51f|f4f4f0|1b2f66|78|tr|pt
Roterdã Alvirrubro|ROT|d3242c|f4f4f0|17171a|17171a|77|nl|ar
Bruges Azul|BRU|1c4fa0|17171a|17171a|1c4fa0|77|nl|oa
Como Azul|COM|2166b8|f4f4f0|2166b8|2166b8|77|it|es
Lens Rubro-Amarelo|LEN|d9262b|f4c81c|17171a|d9262b|77|fr|oa
Praga Alvirrubro|PRA|d52630|f4f4f0|f4f4f0|d52630|75|cz|gh
Donetsk Laranja|DON|f07c1b|17171a|17171a|f07c1b|75|ua|br
Bodø Amarelo|BOD|f7d917|17171a|f7d917|f7d917|75|no|no
Atenas Aurinegro|ATE|f4cb1f|17171a|17171a|f4cb1f|74|gr|es
Stavanger Azul|STA|1d3f86|f4f4f0|f4f4f0|1d3f86|70|no|gh
Linz Alvinegro|LIN|1b1b1f|f4f4f0|1b1b1f|f4f4f0|70|de|hr
Bratislava Celeste|BRT|5fb3e0|f4f4f0|5fb3e0|f4f4f0|70|cz|ar
Baku Azul|BAK|2a6fc4|f4f4f0|f4f4f0|2a6fc4|69|uz|pt`);

const NACOES = ler('nacoes', `
Espanha|ESP|c8202c|f3c21b|1f2f63|c8202c|88|es
França|FRA|24408e|f4f4f0|f4f4f0|c8202c|88|fr|oa
Argentina|ARG|86c3ea|ffffff|1c2340|f4f4f0|88|es
Inglaterra|ING|f5f5f1|1d2f66|1d2f66|f5f5f1|87|en
Brasil|BRA|f6d62b|0f8049|2456ad|f5f5f1|87|br
Portugal|POR|a81f33|0f7a43|0f7a43|a81f33|86|pt
Alemanha|ALE|f5f5f1|17171a|17171a|f5f5f1|85|de|tr
Holanda|HOL|f2791f|17171a|f4f4f0|f2791f|85|nl
Bélgica|BEL|bf2230|f2c521|17171a|bf2230|82|nl|fr
Marrocos|MAR|b8202e|0f7a43|0f7a43|b8202e|82|ar
Croácia|CRO|f5f5f1|d3242c|f5f5f1|1d3f86|82|hr
Colômbia|COL|f6d327|1f3f8a|1f3f8a|c8202c|81|es
Uruguai|URU|6fb7e3|17171a|17171a|17171a|81|es
Noruega|NOR|c5202e|f4f4f0|f4f4f0|1d2f66|81|no
Suíça|SUI|d3242c|f4f4f0|f4f4f0|d3242c|80|de|hr
Japão|JAP|23408f|f4f4f0|f4f4f0|23408f|80|jp
Senegal|SEN|f4f4f0|0f8049|f4f4f0|f4f4f0|80|oa
Estados Unidos|EUA|f5f5f1|c8202c|1d2f66|f5f5f1|79|en|es
México|MEX|0f6e46|f4f4f0|f4f4f0|b8202e|79|es
Equador|EQU|f6d62b|1f3f8a|1f3f8a|c8202c|79|es
Áustria|AUT|c8202c|f4f4f0|f4f4f0|c8202c|79|de|hr
Turquia|TUR|d3202c|f4f4f0|d3202c|d3202c|79|tr
Suécia|SUE|f6d52a|1f56a8|1f56a8|f6d52a|78|no
Coreia do Sul|COR|d42a36|17171a|17171a|d42a36|78|kr
Costa do Marfim|CIV|f0801f|f4f4f0|f0801f|0f8049|78|oa|fr
Argélia|ALG|f4f4f0|0f7a43|f4f4f0|f4f4f0|78|ar|fr
Egito|EGI|bf1f2b|17171a|f4f4f0|17171a|77|ar
Austrália|AUS|f4c42a|0f6e46|0f6e46|f4f4f0|76|en|hr
Paraguai|PAG|d0252f|f4f4f0|1f4496|1f4496|76|es
Canadá|CAN|cf2030|f4f4f0|cf2030|cf2030|76|en|fr
Irã|IRA|f4f4f0|cf2030|f4f4f0|f4f4f0|76|ir
Escócia|ESC|1d2c58|f4f4f0|f4f4f0|1d2c58|76|en
Tchéquia|TCH|cf2030|1f3f8a|f4f4f0|1f3f8a|76|cz
Bósnia e Herzegovina|BOS|1f4fa8|f4d42a|1f4fa8|1f4fa8|75|hr
Tunísia|TUN|f4f4f0|cf2030|f4f4f0|f4f4f0|75|ar|fr
Gana|GAN|f4f4f0|17171a|f4f4f0|f4f4f0|75|gh
RD do Congo|RDC|3b8fd6|f4d42a|3b8fd6|cf2030|75|cd|fr
Panamá|PAN|cf2030|1f3f8a|cf2030|cf2030|74|es
Uzbequistão|UZB|f4f4f0|2f8fd0|2f8fd0|f4f4f0|74|uz
Arábia Saudita|ARS|0f7a48|f4f4f0|f4f4f0|0f7a48|73|ar
Catar|CAT|7a1f3a|f4f4f0|f4f4f0|7a1f3a|73|ar
África do Sul|AFS|f5c92a|0f6e46|0f6e46|f5c92a|73|za
Iraque|IRQ|0f7a43|f4f4f0|f4f4f0|0f7a43|72|ar
Jordânia|JOR|f4f4f0|bf1f2b|f4f4f0|f4f4f0|72|ar
Cabo Verde|CAB|1f4496|f4f4f0|1f4496|1f4496|72|pt|oa
Nova Zelândia|NZE|f5f5f1|17171a|f5f5f1|f5f5f1|70|en
Haiti|HAI|1f3f94|cf2030|cf2030|1f3f94|68|fr
Curaçao|CUR|1f4fa8|f6d62b|1f4fa8|1f4fa8|68|nl|es`);

export const TIMES: readonly Ficha[] = [...BRASIL, ...EUROPA, ...NACOES];
export const NOME_LIGA: Readonly<Record<Liga, string>> = { nacoes: 'Copa das Nações', europa: 'Taça Continental', brasil: 'Liga Brasil' };
