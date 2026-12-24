// Tópicos do catálogo jurídico (IDs fixos do import lume-import-2027.json): lei seca de cada um e o assunto
// que precisa vir antes. Usado pelas rotas de estudo (src/lib/route.ts). Tópico fora desta lista não tem base.
export const TOPIC_GUIDE: Record<string, { lei?: string; base?: string }> = {
  // Direito Constitucional
  '54e7b775-c40b-505f-82d1-9e89a9443f19': { lei: "CF art. 60; ADCT arts. 2º e 3º" }, // Poder constituinte, reforma e mutação constitucional
  '5fb76e9e-4c0a-5a96-a0dd-6f8aa5332627': { lei: "preâmbulo e ADCT (noções)" }, // Conceito, estrutura e classificação das constituições; preâmbulo e ADCT
  'fbcf165a-2372-5283-8d18-35f6466867ce': { lei: "CF arts. 1º a 4º" }, // Princípios fundamentais
  '4d430eb9-c581-5b24-ba99-f9e21829f10c': { lei: "CF art. 5º, §§ 1º a 3º" }, // Teoria geral dos direitos fundamentais
  '6f000967-a2db-521b-b047-f0fb1e7b8e4e': { lei: "CF art. 5º (incisos I a LXXIX)", base: '4d430eb9-c581-5b24-ba99-f9e21829f10c' }, // Direitos e deveres individuais e coletivos
  '874f55d1-72dd-5e36-a30b-a8a7b61fd630': { lei: "CF art. 5º, LXVIII a LXXIII; Leis 12.016/09, 13.300/16, 9.507/97 e 4.717/65" }, // Remédios constitucionais
  'f47c75f2-59f4-5fab-be5b-0c83751ccfef': { lei: "CF arts. 6º a 11" }, // Direitos sociais e dos trabalhadores
  '2816fb6b-1411-5756-98f3-4bd768e9c670': { lei: "CF arts. 12 e 13" }, // Nacionalidade
  '30f00a94-0942-59ad-b788-e972b86c90ad': { lei: "CF arts. 14 a 17; LC 64/90 (inelegibilidades)" }, // Direitos políticos e partidos políticos
  '001a2ea5-603d-5a9d-b37b-e06ad489bb51': { lei: "CF arts. 18 a 33" }, // Organização do Estado
  'c13bc196-6ab5-558f-b22e-56798dfa0194': { lei: "CF arts. 34 a 36" }, // Intervenção federal e estadual
  '7f6e8e3f-aefc-5f12-b08a-e06148e959ec': { lei: "CF arts. 37 a 41" }, // Administração Pública e servidores na CF
  '30607481-42a1-545f-ae4c-3622c35fe14f': { lei: "CF arts. 44 a 58" }, // Poder Legislativo
  '1af628e4-e2e8-5743-acea-0ad2aa2967f1': { lei: "CF arts. 59 a 69", base: '30607481-42a1-545f-ae4c-3622c35fe14f' }, // Processo legislativo e espécies normativas
  'b5993794-5954-5006-a45b-71882695b2ee': { lei: "CF arts. 70 a 75" }, // Fiscalização contábil, financeira e orçamentária; Tribunal de Contas
  '633fa9c7-2457-55eb-8ed8-d50abb6ef5b3': { lei: "CF arts. 76 a 91" }, // Poder Executivo
  'd3d507b2-7dba-5389-8ab4-1a615aa849ea': { lei: "CF arts. 92 a 126 e as súmulas vinculantes" }, // Poder Judiciário
  'f56d2e71-eaea-58ef-bce3-f2eb7c5fcc67': { lei: "CF arts. 127 a 135" }, // Funções essenciais à Justiça
  '7cd78eb3-498f-5d91-8ace-8ebef87812a4': { lei: "CF arts. 136 a 144" }, // Defesa do Estado
  'd1982875-da3b-5aef-86a4-48c3083014bb': { lei: "CF arts. 145 a 162" }, // Sistema tributário nacional
  '89cec6a2-57e2-5315-96b5-013dda733efd': { lei: "CF arts. 163 a 169" }, // Finanças públicas e orçamentos
  '24c6c986-fa15-5f60-a714-620ed68b5de2': { lei: "CF arts. 170 a 192" }, // Ordem econômica e financeira
  '8919fa4c-6af8-5094-a8c7-1ded9281162d': { lei: "CF arts. 193 a 232" }, // Ordem social
  '674bf212-be6d-5af0-b91d-3e1b71030797': { lei: "CF arts. 97, 102 e 103; Leis 9.868/99 e 9.882/99" }, // Controle de constitucionalidade
  'fbac0d53-68d2-55cf-ae4f-bbddacece7ee': { lei: "CF art. 125, § 2º", base: '674bf212-be6d-5af0-b91d-3e1b71030797' }, // Controle de constitucionalidade estadual e municipal; simetria
  // Direito Administrativo
  '971cb20f-013d-5e83-9cf9-51cca4c01331': { lei: "CF art. 37, caput; LINDB arts. 20 a 30; Lei 9.784/99 art. 2º" }, // Regime jurídico-administrativo e princípios
  '17b4063a-c325-51aa-af24-b9ce243ba9da': { lei: "DL 200/67 arts. 4º, 5º e 10" }, // Organização administrativa
  '2533ed41-946c-58a9-bdd4-7b270721983b': { lei: "CF arts. 37, XIX e XX, e 173; Lei 13.303/16; Lei 13.848/19", base: '17b4063a-c325-51aa-af24-b9ce243ba9da' }, // Administração indireta
  '151d7332-fc65-540f-abe5-707e746e049c': { lei: "Leis 9.637/98, 9.790/99 e 13.019/14" }, // Terceiro setor
  'c5fd9e1b-82be-591f-be2f-0a3a645c6b0d': { lei: "CTN art. 78; CF art. 84, IV e VI" }, // Poderes administrativos
  'e4e2d5dc-6d27-57eb-a8c7-395a4b007404': { lei: "Lei 9.784/99 arts. 50 a 55; Súmulas 346 e 473 do STF" }, // Atos administrativos
  '299ff971-a7c2-5864-83ab-15a8269ec1f3': { lei: "Lei 9.784/99 (inteira)", base: 'e4e2d5dc-6d27-57eb-a8c7-395a4b007404' }, // Processo administrativo federal
  'e95a0033-c241-54b7-a5c0-b2c17eaab859': { lei: "Lei 14.133/21 arts. 1º a 88" }, // Licitações
  '065094b0-924b-56c5-b77a-407f53bc7d39': { lei: "Lei 14.133/21 arts. 89 a 154", base: 'e95a0033-c241-54b7-a5c0-b2c17eaab859' }, // Contratos administrativos
  '5967aa37-8c0e-56a2-9c62-3add65b59f92': { lei: "CF art. 175; Leis 8.987/95 e 13.460/17" }, // Serviços públicos, concessões e permissões
  'c928479c-e3f8-5428-a612-fce9e9b5e4e8': { lei: "Leis 11.079/04 e 11.107/05", base: '5967aa37-8c0e-56a2-9c62-3add65b59f92' }, // Parcerias público-privadas
  '24179415-5af9-50ba-bac6-06443f6f623b': { lei: "CF arts. 37 a 41" }, // Agentes públicos
  'b2a0f660-e65a-5c66-8403-9467b0532da0': { lei: "Lei 8.112/90 (provimento, vacância, direitos, deveres, PAD)", base: '24179415-5af9-50ba-bac6-06443f6f623b' }, // Regime jurídico dos servidores federais
  'd1802112-9546-522d-a203-7ddd14df4426': { lei: "CF arts. 5º, XXIV e XXV, 182, 184 e 243; DL 3.365/41; DL 25/37" }, // Intervenção do Estado na propriedade
  '7082ec3e-a470-531c-8da5-08539936741e': { lei: "CF arts. 170 a 181; Leis 13.848/19 e 13.874/19" }, // Intervenção no domínio econômico e regulação
  'b6575a2f-d457-5016-b9c6-af6c69509f3f': { lei: "CC arts. 98 a 103; CF arts. 20, 26, 183, § 3º, e 191, parágrafo único" }, // Bens públicos
  '158d5b9c-bd4d-50a3-8431-76947410e0f7': { lei: "CF arts. 70 a 75" }, // Controle da Administração
  'c26bddf9-df13-5d62-b3e8-0f8043dab424': { lei: "CF art. 37, § 6º; CC art. 43" }, // Responsabilidade civil do Estado
  'cd80be9e-9039-55d5-873e-6ac7c5e2eebb': { lei: "Lei 8.429/92 (redação da Lei 14.230/21)" }, // Improbidade administrativa
  '49a27b5b-280e-5229-9c07-cf7f698fec39': { lei: "Lei 12.846/13", base: 'cd80be9e-9039-55d5-873e-6ac7c5e2eebb' }, // Lei Anticorrupção
  'dcf25384-a1ad-58bf-943e-c7ded843269b': { lei: "Decreto 20.910/32; Lei 9.784/99 art. 54; Lei 9.873/99" }, // Prescrição e decadência nas relações administrativas
  '0f23d287-03b7-5433-8622-a2a7ede0a053': { lei: "Lei 12.527/11" }, // Lei de Acesso à Informação
  '20e282d9-f626-5437-8bd5-3387ceba728c': { lei: "Decreto 1.171/94" }, // Código de Ética do servidor federal
  // Direito Civil
  '6df0fb28-bd1b-5121-9747-571315a44fab': { lei: "LINDB arts. 1º a 19" }, // LINDB
  'de0cf0b1-811a-57ed-95ed-5767f0d3e33d': { lei: "CC arts. 1º a 39 e 70 a 78" }, // Pessoas naturais
  '5bdab6a6-981e-5aa9-b68b-ad74ae8fbfdd': { lei: "CC arts. 11 a 21", base: 'de0cf0b1-811a-57ed-95ed-5767f0d3e33d' }, // Direitos da personalidade
  'c2b14d97-88b0-5baa-8a6b-a4887f9b8bdb': { lei: "Lei 13.146/15 arts. 84 a 87; CC arts. 3º, 4º e 1.767 a 1.783-A", base: 'de0cf0b1-811a-57ed-95ed-5767f0d3e33d' }, // Estatuto da Pessoa com Deficiência, curatela e tomada de decisão apoiada
  '3cdba221-bfc0-5b38-b775-919375d17774': { lei: "CC arts. 40 a 69 (art. 50!); CPC arts. 133 a 137" }, // Pessoas jurídicas e desconsideração da personalidade jurídica
  'ed48661d-5252-559d-936d-5edd5ca53ea6': { lei: "CC arts. 79 a 103; Lei 8.009/90" }, // Bens e bem de família
  '62a98ed3-84ac-5e88-a1c7-f34e9c34a2ea': { lei: "CC arts. 104 a 137" }, // Fatos e negócios jurídicos
  '6626c9cf-b4b9-5117-a095-c4f6b3731b79': { lei: "CC arts. 138 a 184", base: '62a98ed3-84ac-5e88-a1c7-f34e9c34a2ea' }, // Defeitos e invalidade do negócio jurídico
  'c8a12ede-d146-500d-a0fe-4badc7472026': { lei: "CC arts. 186 a 188" }, // Atos ilícitos e abuso de direito
  'bc59e7fa-07bd-5c4d-8f09-2f5c9bae5c3c': { lei: "CC arts. 189 a 211" }, // Prescrição e decadência
  '6cfc7f9f-60f6-561c-9801-9e5e438d728e': { lei: "CC arts. 233 a 303" }, // Obrigações
  'd0a4f33e-3c5d-5604-b2c7-3be2950b8b0b': { lei: "CC arts. 304 a 420", base: '6cfc7f9f-60f6-561c-9801-9e5e438d728e' }, // Adimplemento, extinção e inadimplemento
  '5c5f01cc-9a65-5d7f-a032-471cf51b8967': { lei: "CC arts. 421 a 480", base: '62a98ed3-84ac-5e88-a1c7-f34e9c34a2ea' }, // Teoria geral dos contratos
  'eaacbdc7-4f48-5862-8b88-55214f0c1c0d': { lei: "CC arts. 481 a 853 (foco: compra e venda, doação, locação com a Lei 8.245/91, fiança, seguro)", base: '5c5f01cc-9a65-5d7f-a032-471cf51b8967' }, // Contratos em espécie
  'b84301c5-1e9a-5d16-a3c5-c9f812a19551': { lei: "CC arts. 854 a 886" }, // Atos unilaterais
  '4b3d3989-fac4-5c8a-98df-e0a174e2c7d9': { lei: "CC arts. 927 a 954", base: 'c8a12ede-d146-500d-a0fe-4badc7472026' }, // Responsabilidade civil
  '02a4ed81-e28b-57c6-be9f-24769857aae3': { lei: "CC arts. 1.196 a 1.224" }, // Posse
  '9abf4b51-87b5-5e13-9809-413aa81ebdd3': { lei: "CC arts. 1.228 a 1.313; CF arts. 183 e 191", base: '02a4ed81-e28b-57c6-be9f-24769857aae3' }, // Propriedade
  'dacb4d76-81e6-5197-a49b-709224b0d04e': { lei: "CC arts. 1.314 a 1.358-U", base: '9abf4b51-87b5-5e13-9809-413aa81ebdd3' }, // Condomínio
  '7e51aab0-1f5a-5c02-8453-6f0ef69bab9f': { lei: "CC arts. 1.359 a 1.510-E; Lei 9.514/97", base: '9abf4b51-87b5-5e13-9809-413aa81ebdd3' }, // Direitos reais sobre coisa alheia e de garantia; propriedade fiduciária
  '1cf33b3f-beee-52b1-9276-6b7eaf24f6f1': { lei: "CF art. 226; CC arts. 1.511 a 1.783" }, // Família
  '98249e19-c7b0-5bd6-89c1-381b49e4429b': { lei: "CC arts. 1.784 a 2.027", base: '1cf33b3f-beee-52b1-9276-6b7eaf24f6f1' }, // Sucessões
  '4f5f6fa6-7a1f-50de-9cbe-b7fc67e8e230': { lei: "Lei 6.015/73 (noções)" }, // Registros públicos
  '194db21e-263f-599d-a340-13a3bd75b5ee': { lei: "ECA, Estatuto da Juventude e Estatuto da Pessoa Idosa (parte civil)" }, // ECA, Estatuto da Juventude e Estatuto da Pessoa Idosa
  'db63eb5a-9f66-598a-9018-7cb1f80c1d80': { lei: "Leis 12.965/14 e 13.709/18" }, // Marco Civil da Internet e LGPD
  'db88a406-aa35-5304-8101-335dce6969d1': { lei: "Lei 14.711/23" }, // Marco legal das garantias
  // Direito Processual Civil
  '3ac9acee-cb31-5a61-a62d-c2c8fcaee028': { lei: "CPC arts. 1º a 15" }, // Normas fundamentais e aplicação das normas processuais
  '912d7455-893d-59d8-8448-e9953788083d': { lei: "CPC arts. 16 a 41" }, // Jurisdição e ação; cooperação nacional e internacional
  '55d69b0d-3711-5f26-ace6-575a6883ba26': { lei: "CPC arts. 42 a 69", base: '912d7455-893d-59d8-8448-e9953788083d' }, // Competência interna
  '8bdcce36-fa88-5273-80ec-adf75dc8ee82': { lei: "CPC arts. 70 a 112 e 139 a 187" }, // Sujeitos do processo
  '12e1d48a-f683-5068-9e47-6774ddad13b0': { lei: "CPC arts. 113 a 138", base: '8bdcce36-fa88-5273-80ec-adf75dc8ee82' }, // Litisconsórcio e intervenção de terceiros
  'a96628f2-b16f-52a8-967a-9fe47286dca0': { lei: "CPC arts. 188 a 293" }, // Atos processuais
  '67ef51ae-4591-5a16-bf22-7909092c5032': { lei: "CPC arts. 294 a 311" }, // Tutela provisória
  'd0aa23ea-6137-5421-afcc-9e2e49f26e91': { lei: "CPC arts. 312 a 317 e 485 a 488" }, // Formação, suspensão e extinção do processo
  '586b58f7-da14-589a-9716-fa631a4f57ac': { lei: "CPC arts. 318 a 357" }, // Procedimento comum
  '110df547-c22f-5d21-b207-be027c87d43b': { lei: "CPC arts. 369 a 484", base: '586b58f7-da14-589a-9716-fa631a4f57ac' }, // Provas
  '692f86f2-f94e-592c-9b91-7a542717a6c5': { lei: "CPC arts. 489 a 508 e 926 a 928", base: '586b58f7-da14-589a-9716-fa631a4f57ac' }, // Sentença, coisa julgada e precedentes
  'ae5a7c26-3ee3-5a07-989a-81c822fd33bc': { lei: "CPC arts. 509 a 538", base: '692f86f2-f94e-592c-9b91-7a542717a6c5' }, // Liquidação e cumprimento de sentença
  'dc2b2c4c-e1af-592e-b663-58e5fcc9b4e5': { lei: "CPC arts. 771 a 925", base: 'ae5a7c26-3ee3-5a07-989a-81c822fd33bc' }, // Processo de execução e defesas do executado
  'd700b36f-c70d-54b7-aad1-61058bd28120': { lei: "CPC arts. 183, 496, 534, 535 e 910; CF art. 100", base: 'ae5a7c26-3ee3-5a07-989a-81c822fd33bc' }, // Fazenda Pública em juízo
  '20d57b20-73c6-5db1-a91d-dc2af101d46d': { lei: "CPC arts. 994 a 1.008", base: '692f86f2-f94e-592c-9b91-7a542717a6c5' }, // Teoria geral dos recursos
  '9072af7b-89d8-53d3-952b-eda9bfedb257': { lei: "CPC arts. 1.009 a 1.044", base: '20d57b20-73c6-5db1-a91d-dc2af101d46d' }, // Recursos em espécie
  'bd1d0c63-46ef-500f-a245-5a4d8c19d2a4': { lei: "CPC arts. 926 a 993", base: '20d57b20-73c6-5db1-a91d-dc2af101d46d' }, // Processos nos tribunais
  '3600b039-f9b4-500c-9712-50c89d933de6': { lei: "CPC arts. 539 a 770", base: '586b58f7-da14-589a-9716-fa631a4f57ac' }, // Procedimentos especiais
  '7e1ce910-c064-5af3-a94f-db0c52284c4c': { lei: "Leis 9.099/95, 10.259/01 e 12.153/09" }, // Juizados Especiais
  'f4711e8c-1594-52a6-a337-f9280232727d': { lei: "Lei 7.347/85; CDC arts. 81 a 104; Lei 4.717/65" }, // Processo coletivo
  '7101efcc-c8c9-5e99-8240-336536ff5aa7': { lei: "Lei 12.016/09" }, // Mandado de segurança individual
  '2f088602-66c8-5d4c-a405-bdadd67588f9': { lei: "CPC arts. 82 a 102" }, // Custas, honorários e gratuidade da justiça
  'bb8169f3-5b6b-5c51-86e2-5c9b8b55fca0': { lei: "CPC arts. 165 a 175; Leis 13.140/15 e 9.307/96" }, // Mediação, conciliação e arbitragem
  // Direitos Humanos
  'fba2a608-d432-5712-87d3-679e12beebee': { lei: "CF art. 5º, §§ 2º e 3º" }, // Teoria geral, fundamentos, gerações e características dos direitos humanos
  '04e0f36e-73af-5850-8c12-979e36a78a7a': { lei: "DUDH; PIDCP; PIDESC" }, // Sistema global
  'c7e6b923-c0aa-595a-aaf2-614b4dd81df1': { lei: "Convenção Americana (Pacto de San José); Protocolo de San Salvador" }, // Sistema interamericano
  'd0c6fa4d-42f1-5353-a7d8-9c6525b23cae': { lei: "casos contra o Brasil (Ximenes Lopes, Gomes Lund, Favela Nova Brasília, Herzog, Povo Xucuru, Márcia Barbosa)", base: 'c7e6b923-c0aa-595a-aaf2-614b4dd81df1' }, // Jurisprudência da Corte IDH
  'd3c22a21-26a5-56ab-a34a-2a6c0e979c47': { lei: "CF art. 5º, §§ 2º a 4º; RE 466.343 (supralegalidade)" }, // Incorporação e hierarquia dos tratados de DH no Brasil
  'd4c6cf5d-7de4-5b0c-ae72-74f9f1f929b0': { lei: "CADH arts. 1º e 2º; Recomendação CNJ 123/2022", base: 'd3c22a21-26a5-56ab-a34a-2a6c0e979c47' }, // Controle de convencionalidade
  '48740a66-6017-5ae8-ba64-537e991114ad': { lei: "CF arts. 1º, III, 4º, II, e 109, V-A e § 5º (IDC)" }, // Direitos humanos na CF/88 e jurisprudência do STF
  '1dc32256-62ff-5f26-ba87-da47efcc3992': { lei: "Leis 11.340/06, 12.288/10, 13.146/15 e 9.474/97" }, // Grupos vulneráveis
  '549a6e00-7a44-5ffd-bb1b-be615919ab5c': { lei: "Convenção 169 da OIT; CF arts. 231 e 232; ADCT art. 68" }, // Povos indígenas e comunidades tradicionais
  '812d2903-9ab8-5579-8a05-9140346e2163': { lei: "Princípios Orientadores da ONU sobre Empresas e DH; Decreto 9.571/18; ODS da Agenda 2030" }, // Direitos humanos e empresas; Agenda 2030
  'c699f0f2-ec4e-5e3b-abc4-9fc525073dcf': { lei: "Convenções OIT 29, 105, 100, 111, 138, 182 e 190" }, // Convenções da OIT sobre direitos humanos
  '8e09106d-0153-5b6b-8b86-43dc64c840e2': { lei: "Leis 12.288/10, 9.029/95, 12.764/12 e 14.540/23" }, // Legislação antidiscriminatória nacional
  // Direito Penal
  'fc1a5018-4b95-5ec8-9a97-b80a73f74dce': { lei: "CP arts. 1º a 3º" }, // Princípios, fontes e interpretação da lei penal
  'f3518654-5df1-502c-ae32-0504a5d1df5f': { lei: "CP arts. 4º a 12" }, // Aplicação da lei penal no tempo e no espaço
  'a9dba3f8-f95f-5380-a7aa-cb6b0833f07f': { lei: "CP art. 13" }, // Teoria do crime
  '2b7f406b-af80-5fe5-9852-e9291db9ff24': { lei: "CP arts. 18 a 20", base: 'a9dba3f8-f95f-5380-a7aa-cb6b0833f07f' }, // Tipicidade, dolo, culpa, erro de tipo e preterdolo
  'b778b6b9-b810-5846-ad90-e3c42d98dde9': { lei: "CP arts. 14 a 17", base: '2b7f406b-af80-5fe5-9852-e9291db9ff24' }, // Iter criminis
  '3637730c-3cac-5969-835d-a35f7b1dc1d7': { lei: "CP arts. 23 a 25", base: 'a9dba3f8-f95f-5380-a7aa-cb6b0833f07f' }, // Ilicitude e excludentes
  'c22e3905-eecc-5006-bc3f-032c622bb01b': { lei: "CP arts. 21, 22 e 26 a 28", base: 'a9dba3f8-f95f-5380-a7aa-cb6b0833f07f' }, // Culpabilidade, imputabilidade e erro de proibição
  'b0fd018c-5d03-57f9-b1ca-ca653493523c': { lei: "CP arts. 29 a 31", base: 'a9dba3f8-f95f-5380-a7aa-cb6b0833f07f' }, // Concurso de pessoas
  '367ef6f2-5a43-5094-aaa2-2f0083f84aa2': { lei: "CP arts. 32 a 68 e 77 a 90" }, // Penas
  '90cb8183-81e4-5d1b-949c-ba5b82608a35': { lei: "CP arts. 69 a 76", base: '367ef6f2-5a43-5094-aaa2-2f0083f84aa2' }, // Concurso de crimes e crime continuado
  '2211782c-457d-5454-9cf8-8d78c65dfd4b': { lei: "CP arts. 91 a 99", base: '367ef6f2-5a43-5094-aaa2-2f0083f84aa2' }, // Efeitos da condenação, reabilitação e medidas de segurança
  '29a09ff8-ea5a-5579-ad91-f96665a73b74': { lei: "CP arts. 100 a 106" }, // Ação penal
  '89c7a6b9-9ce1-50de-b290-91162302fbd0': { lei: "CP arts. 107 a 120", base: '367ef6f2-5a43-5094-aaa2-2f0083f84aa2' }, // Extinção da punibilidade e prescrição
  'f316df22-9ecb-54d3-908a-2181751bd503': { lei: "CP arts. 121 a 154-B", base: '2b7f406b-af80-5fe5-9852-e9291db9ff24' }, // Crimes contra a pessoa
  '019466b0-b33f-56fb-91d4-73648366e3f5': { lei: "CP arts. 155 a 183-A", base: '2b7f406b-af80-5fe5-9852-e9291db9ff24' }, // Crimes contra o patrimônio
  'c152676b-052c-54b5-9abc-db043cccf358': { lei: "CP arts. 213 a 234-C", base: '2b7f406b-af80-5fe5-9852-e9291db9ff24' }, // Crimes contra a dignidade sexual
  '2e007ce1-b0bf-57e8-93a8-f2f1879e0a6d': { lei: "CP arts. 289 a 311-A", base: '2b7f406b-af80-5fe5-9852-e9291db9ff24' }, // Crimes contra a fé pública
  '9192a1a4-9b2b-5ff9-86da-53349b2b9372': { lei: "CP arts. 312 a 359-H (licitações: 337-E a 337-P)", base: '2b7f406b-af80-5fe5-9852-e9291db9ff24' }, // Crimes contra a Administração Pública
  'c12340af-7418-5f15-8033-82f4ce38a76e': { lei: "Leis 8.137/90 e 7.492/86; Lei 9.605/98 art. 3º" }, // Direito penal econômico e responsabilidade penal da PJ
  // Direito Processual Penal
  '4f79f027-df3a-574e-b87a-741b5839b7ee': { lei: "CPP arts. 1º a 3º-F" }, // Princípios, sistemas e lei processual penal no tempo e no espaço
  'd3fe1a83-2e81-5ef4-a17b-ad2c7e35cef2': { lei: "CPP arts. 4º a 23 e 28-A" }, // Inquérito policial, investigação e acordo de não persecução penal
  '60e16894-cff9-585f-b638-9cda19e2c335': { lei: "CPP arts. 24 a 68", base: 'd3fe1a83-2e81-5ef4-a17b-ad2c7e35cef2' }, // Ação penal e ação civil ex delicto
  '68c3807e-9db9-5823-bb84-dc5d02f028c2': { lei: "CPP arts. 69 a 91; CF art. 109" }, // Jurisdição e competência
  'aa4ea16e-f682-507a-8b3e-32e3cebb99ef': { lei: "CPP arts. 92 a 154" }, // Questões e processos incidentes; medidas assecuratórias
  '5e2575d4-8b9a-53cc-ab3b-61c3ea71006c': { lei: "CPP arts. 155 a 250 (cadeia de custódia: 158-A a 158-F)" }, // Provas
  '401f57c6-22b1-592d-8ce5-70ec4ce6360d': { lei: "CPP arts. 251 a 281 e 351 a 372" }, // Sujeitos processuais, citação e intimação
  'd7671490-af80-5504-8d7e-064764762971': { lei: "CPP arts. 282 a 350" }, // Prisões, medidas cautelares e liberdade provisória
  'c09b6b52-10a9-5906-ae08-1ea73bbc7742': { lei: "CPP arts. 394 a 497; Lei 9.099/95 arts. 60 a 92", base: '60e16894-cff9-585f-b638-9cda19e2c335' }, // Procedimentos
  'b19b8d1a-83cb-50ba-8f35-b90a391bca2a': { lei: "CPP arts. 381 a 393" }, // Sentença e coisa julgada
  'c9cf03a4-52cc-588b-bbc7-6b2ef9e3e829': { lei: "CPP arts. 563 a 573" }, // Nulidades
  'e22ebe09-f4d1-58cb-adff-df94e15f32ea': { lei: "CPP arts. 574 a 667", base: 'b19b8d1a-83cb-50ba-8f35-b90a391bca2a' }, // Recursos e ações autônomas
  '86bc0adf-1196-5a40-892b-0f8336d12123': { lei: "Lei 7.210/84" }, // Execução penal
  // Direito Previdenciário
  'e96d9e4b-57b6-514a-b4a3-73100ebbcebe': { lei: "CF arts. 194 e 195" }, // Seguridade social
  '03fa7d2e-a7a0-5b16-855b-00075c8a967a': { lei: "Lei 8.213/91 arts. 10 a 17" }, // Segurados, dependentes, filiação e inscrição
  '69a831e7-c7bc-50f0-a7b5-25cdb54f429e': { lei: "CF art. 195; Lei 8.212/91 arts. 10 a 33", base: 'e96d9e4b-57b6-514a-b4a3-73100ebbcebe' }, // Custeio
  'f733c12a-6e28-50fe-9153-318e2e3f1f53': { lei: "Lei 8.213/91 arts. 15 e 24 a 40", base: '03fa7d2e-a7a0-5b16-855b-00075c8a967a' }, // Carência, qualidade de segurado e cálculo dos benefícios
  '1ce89c2a-b0dc-5f94-8faa-c39ae0eddbd3': { lei: "CF art. 201; EC 103/19; Lei 8.213/91 arts. 42 a 58", base: 'f733c12a-6e28-50fe-9153-318e2e3f1f53' }, // Aposentadorias
  '72171798-7fa1-5131-8b91-89042524276c': { lei: "Lei 8.213/91 arts. 59 a 87", base: 'f733c12a-6e28-50fe-9153-318e2e3f1f53' }, // Auxílios, pensão por morte, salário-maternidade e demais benefícios
  'c0e1dedf-4808-5470-b0c0-f5f9bd1dada3': { lei: "Lei 8.213/91 arts. 19 a 23 e 118" }, // Acidente do trabalho
  '6999fbd5-939c-52bd-8b85-1de2b605e54f': { lei: "CF arts. 203 e 204; Lei 8.742/93 arts. 20 a 21-B" }, // Assistência social e BPC
  '22aa52a1-834d-5a97-b845-dcbcd0301c31': { lei: "CF arts. 40 e 202; LC 108/01 e LC 109/01" }, // Regime próprio dos servidores e previdência complementar
  '77957551-28c9-51c9-9897-a1142f2262cf': { lei: "CF art. 109, § 3º; Lei 8.213/91 arts. 103 a 104", base: '72171798-7fa1-5131-8b91-89042524276c' }, // Ações previdenciárias e jurisprudência
  // Direito Tributário
  'a93ca2e7-7b6e-5716-92c5-fb73b7dc1d68': { lei: "CTN arts. 3º a 8º, 16, 77 e 81; CF arts. 145, 148 e 149" }, // Tributo, espécies tributárias e competência
  '6234d0c7-5e0a-51fa-a3be-0f3ca35df2df': { lei: "CF arts. 150 a 152; CTN arts. 9º a 15" }, // Princípios e limitações ao poder de tributar; imunidades
  '6a7e90b3-6a43-59f8-974e-6330ae5375a3': { lei: "CTN arts. 96 a 112" }, // Legislação tributária
  '74db926c-e83f-51a3-857d-6fff102878d7': { lei: "CTN arts. 113 a 127", base: 'a93ca2e7-7b6e-5716-92c5-fb73b7dc1d68' }, // Obrigação tributária, fato gerador e sujeição passiva
  'a7273265-2194-57f0-8eb6-f045303e7a03': { lei: "CTN arts. 128 a 138", base: '74db926c-e83f-51a3-857d-6fff102878d7' }, // Responsabilidade tributária
  '3a95b735-f726-5556-939c-93e758142272': { lei: "CTN arts. 139 a 182", base: '74db926c-e83f-51a3-857d-6fff102878d7' }, // Crédito tributário
  '366d4000-a6e6-556d-8f2d-2a0780a6e980': { lei: "CTN arts. 183 a 208", base: '3a95b735-f726-5556-939c-93e758142272' }, // Garantias e privilégios; administração tributária e dívida ativa
  '2a93c11c-c56d-50be-85c8-ff376ab902df': { lei: "CF arts. 153, 155 e 156", base: '6234d0c7-5e0a-51fa-a3be-0f3ca35df2df' }, // Impostos em espécie
  'b0781968-7f24-5478-aa17-97f9943dad9c': { lei: "CF arts. 156-A e 156-B; LC 214/25" }, // Reforma tributária
  '4719c76b-d6a5-52e5-83f7-9e964b5d00c1': { lei: "Lei 6.830/80", base: '3a95b735-f726-5556-939c-93e758142272' }, // Processo tributário
  // Direito do Trabalho
  'bded6cb6-9bf3-5c6f-a31c-ff0854216ac7': { lei: "CLT arts. 1º a 12" }, // Princípios, fontes e relação de emprego
  'c80367ec-a3e9-578f-88a2-e245087e95b9': { lei: "CLT arts. 442 a 456-A e 468 a 476-A", base: 'bded6cb6-9bf3-5c6f-a31c-ff0854216ac7' }, // Contrato de trabalho
  '4c6b9efd-3342-5145-a954-c7d451c19a0c': { lei: "CF art. 7º; CLT arts. 57 a 75, 129 a 153 e 457 a 467" }, // Jornada, intervalos, férias e remuneração
  '7bb2f905-d258-55f1-b6c7-fc07bc6a125b': { lei: "CLT arts. 477 a 500; Leis 8.036/90 e 12.506/11", base: 'c80367ec-a3e9-578f-88a2-e245087e95b9' }, // Extinção do contrato, aviso prévio, FGTS e estabilidades
  '0bfba7a7-750b-547e-bfbd-17c13171d7a0': { lei: "CF arts. 8º e 9º; CLT arts. 511 a 625; Lei 7.783/89" }, // Direito coletivo do trabalho
  '30fe3c1c-a836-5709-8ff3-a082e5c15fcc': { lei: "Lei 6.019/74 arts. 4º-A a 5º-D; Súmula 331 do TST" }, // Terceirização e responsabilidade da Administração Pública
  // Direito Processual do Trabalho
  '7459bee1-d012-589b-a518-a68ef8bf7598': { lei: "CF arts. 111 a 116" }, // Organização e competência da Justiça do Trabalho
  '3de0b4ae-e071-528f-850e-09842dea0300': { lei: "CLT arts. 770 a 852-I", base: '7459bee1-d012-589b-a518-a68ef8bf7598' }, // Procedimentos, audiência e provas
  '8e033012-e997-5973-b1c8-48f62352a639': { lei: "CLT arts. 893 a 901", base: '3de0b4ae-e071-528f-850e-09842dea0300' }, // Recursos trabalhistas
  'd25d1522-aa3f-5299-b589-99cc9632d116': { lei: "CLT arts. 876 a 892", base: '3de0b4ae-e071-528f-850e-09842dea0300' }, // Execução trabalhista, inclusive contra a Fazenda Pública
  '5df27cee-fef6-5ced-9ce7-d341212f8098': { lei: "CLT arts. 836 e 853 a 875", base: '3de0b4ae-e071-528f-850e-09842dea0300' }, // Ação rescisória, MS e ações especiais
}
