const INDUSTRY_TAX_BOOKS = [
  {
    id: 'reforma-fundamentos',
    title: 'O que muda na tributação industrial',
    summary: 'IBS, CBS, IPI, Imposto Seletivo e o calendário de transição.',
    pages: [
      `1. O novo modelo

A reforma do consumo não substitui todos os tributos da indústria. A CBS (Contribuição sobre Bens e Serviços) é federal e sucede PIS/Pasep e Cofins. O IBS (Imposto sobre Bens e Serviços) é de competência compartilhada entre estados, Distrito Federal e municípios e sucede ICMS e ISS. Os dois formam um IVA dual: cada tributo tem apuração própria, embora compartilhem boa parte das regras.

A lógica é tributar o valor agregado: na saída, a empresa apura débitos; na entrada, apropria créditos quando cumpre os requisitos legais. O imposto tende a seguir o destino do consumo, conforme a regra de local da operação. Em venda de mercadoria, o local da entrega ou disponibilização normalmente importa mais que o endereço da fábrica. Confira as exceções antes de parametrizar fretes, entregas diretas e vendas triangulares.`,
      `2. Transição: de 2026 a 2033

2026 é o ano de teste: alíquotas legais de 0,9% para a CBS e 0,1% para o IBS. A legislação prevê dispensa de recolhimento para quem cumprir as obrigações acessórias aplicáveis. Confira o cronograma do documento e as orientações vigentes: dispensa de recolhimento não significa dispensa de adaptação.

Em 2027 entram a CBS em regime regular e o Imposto Seletivo; PIS/Pasep e Cofins deixam de incidir. As alíquotas do IPI ficam reduzidas a zero, com exceção dos produtos com industrialização incentivada na Zona Franca de Manaus, conforme critérios legais. Em 2027 e 2028 o IBS permanece em etapa inicial.

De 2029 a 2032, as alíquotas de ICMS e ISS correspondem, respectivamente, a 90%, 80%, 70% e 60% das previstas na legislação aplicável; o IBS é ampliado nessa transição. Em 2033, o novo modelo passa a funcionar integralmente e ICMS e ISS são extintos. Simule cada ano: não trate a alíquota combinada como um percentual fixo nem antecipe o fim das regras antigas.`,
      `3. Entenda a base e a alíquota

IBS e CBS não integram sua própria base. Use o valor da operação e examine os ajustes legais: frete cobrado como parte da venda, descontos condicionais e outras cobranças podem alterar a base. Desconto incondicional adequadamente documentado recebe tratamento distinto. Na operação real, confira também as exclusões legais durante a transição.

Exemplo didático: base de R$ 100 mil e alíquota combinada hipotética de 25% geram R$ 25 mil de débitos e R$ 125 mil de valor total, se não houver outros componentes. O percentual do exemplo não é alíquota oficial. Na prática, evite somar a carga antiga à nova sobre a mesma referência sem reconstruir a base e a composição do preço.`,
      `4. Roteiro de leitura da legislação

EC 132/2023: estrutura constitucional do IBS, CBS e Imposto Seletivo, destino, não cumulatividade e transição no ADCT. LC 214/2025: incidência, base, local da operação, créditos, regimes especiais e Imposto Seletivo. LC 227/2026: Comitê Gestor do IBS, processo administrativo e alterações na LC 214/2025.

Estes volumes são guias didáticos originais. Para aplicar uma regra, parta da redação consolidada e dos atos vigentes na data da operação. É especialmente importante distinguir o que está em vigor, o que já foi aprovado mas só produz efeitos depois e o que é mera estimativa.`
    ]
  },
  {
    id: 'reforma-creditos',
    title: 'Créditos, compras e custo de produção',
    summary: 'Insumos, máquinas, energia, fornecedores do Simples e apropriação de créditos.',
    pages: [
      `1. Da nota fiscal ao crédito

Para contribuintes do regime regular, a regra geral permite crédito de IBS e CBS sobre aquisições, com ressalvas legais, entre elas bens e serviços de uso ou consumo pessoal. A lógica é mais ampla do que listas antigas de insumos, mas não é automática. Valide o documento fiscal eletrônico, o enquadramento da operação e a extinção do débito correspondente, considerada a disciplina legal aplicável, inclusive regras transitórias.

Procedimento interno: registre a entrada, concilie o documento com o pedido, confirme a condição do crédito na apuração e trate divergências sem duplicar lançamento. Controle IBS e CBS separadamente: um saldo de IBS não abate débito de CBS.`,
      `2. O que mapear na fábrica

Revise matérias-primas, embalagens, componentes, energia, manutenção, serviços contratados, fretes e máquinas. Equipamentos de produção não devem ser tratados automaticamente pelas regras do antigo CIAP; já o saldo legado de ICMS exige controle próprio. Folha de pagamento não é aquisição tributada por IBS/CBS e não gera, por si só, crédito desses tributos.

Nas compras de fornecedor do Simples Nacional, compare o custo líquido. Se ele recolhe IBS e CBS pelo Simples, o crédito do adquirente do regime regular fica limitado ao montante desses tributos devido nesse regime, observados os requisitos. O fornecedor pode optar pelo regime regular de IBS/CBS sem necessariamente sair do Simples para os demais tributos, seguindo as regras da opção.`,
      `3. Exemplo de custo líquido

Suponha fornecedor A cobrando R$ 120 mil no total, com R$ 20 mil de crédito efetivamente apropriável, e fornecedor B cobrando R$ 111 mil, com R$ 5 mil de crédito. Sem outras diferenças, o custo líquido é R$ 100 mil com A e R$ 106 mil com B. A menor nota não foi a compra mais barata para a fábrica. Se o crédito demorar a ser aproveitado, inclua também o custo financeiro da espera.

Se uma venda gerar R$ 25 mil de débitos e houver R$ 20 mil em créditos utilizáveis na mesma proporção entre IBS e CBS, o total líquido ilustrativo será R$ 5 mil. Na operação real, calcule o saldo de cada tributo antes de somar; créditos acumulados seguem procedimentos próprios de compensação ou ressarcimento.`,
      `4. Exceções e saldos antigos

Uma entrada desonerada nem sempre gera crédito. Não presuma que imunidade, isenção, alíquota zero, suspensão ou redução tenham o mesmo efeito. Diferencie crédito destacado, crédito presumido e manutenção de créditos anteriores. Devoluções, cancelamentos, perdas e destinações diferentes das previstas podem exigir ajustes ou estornos; registre a causa e o documento.

Faça um inventário dos saldos de ICMS e PIS/Cofins. Identifique origem, data, documentação, possibilidade de homologação e regras próprias de aproveitamento. Não migre saldos como se fossem créditos novos. Saldos credores de ICMS existentes ao fim de 2032 dependem das condições constitucionais e legais, inclusive homologação; os prazos de utilização não são iguais para todas as origens.`
    ]
  },
  {
    id: 'reforma-fabrica',
    title: 'Operações, notas fiscais e ERP',
    summary: 'Transferências, industrialização por encomenda, devoluções e controles fiscais.',
    pages: [
      `1. Mapeie o negócio antes dos códigos

Monte uma matriz de operações: venda, transferência, devolução, bonificação, amostra, remessa para industrialização, retorno, consignação e venda à ordem. Registre titularidade, destino, finalidade, contraprestação e documento fiscal. Não deduza a incidência apenas do CFOP antigo: a classificação do IBS/CBS depende da operação e do tratamento legal aplicável.

Transferências de bens entre estabelecimentos do mesmo contribuinte não sofrem incidência de IBS/CBS, mas exigem documentação fiscal. Não confunda filial com empresa diferente do mesmo grupo econômico. Nas entradas e saídas, controle separadamente os efeitos de ICMS que ainda existirem durante a transição.`,
      `2. Industrialização por encomenda

Separe três eventos: remessa dos insumos pelo encomendante, retorno dos bens e cobrança da industrialização ou dos materiais próprios. Rastreie propriedade dos insumos, consumo, sobras, perdas e documentos de referência. O fato de haver remessa e retorno não torna automaticamente desonerada a cobrança do industrializador. Aplique a regra correspondente a cada evento, sem copiar automaticamente os tratamentos de IPI, ICMS ou ISS.

Exemplo: a fabricante A envia chapas para corte pela empresa B. Identifique quais chapas continuam pertencendo a A, o que B acrescenta, o que B cobra e onde ocorre a entrega. Se parte da produção for entregue diretamente ao cliente de A, documente a cadeia inteira. Trate também devoluções e retornos parciais nos testes.`,
      `3. Cadastro e emissão fiscal

Para cada produto, mantenha descrição técnica, NCM, unidade e histórico de classificação; para clientes e fornecedores, mantenha endereços e regime tributário. No ERP, separe a regra por operação, produto, vigência e destino; valide CST e cClassTrib conforme as tabelas e notas técnicas aplicáveis ao documento eletrônico. Não invente códigos por analogia.

No ambiente de homologação, teste emissão normal, desconto, frete, entrega em UF diferente, devolução parcial, transferência, exportação, industrialização por encomenda e fornecedores com regimes distintos. Confira XML, autorização, totais, escrituração, contas a pagar/receber e apuração. Preveja rejeições, contingência e correção sem duplicar débito ou crédito.`,
      `4. Fechamento fiscal

Concilie XML autorizado e eventos fiscais com estoque, razão contábil e pagamentos. Na devolução, vincule a nota original, confira quantidade e valor e faça os ajustes de débito e crédito nas partes envolvidas. Separe divergências de classificação, cancelamentos não processados e diferenças de competência. Guarde a evidência de correção.

Checklist mensal: notas rejeitadas resolvidas, operações triangulares conciliadas, pagamentos associados aos documentos, créditos indisponíveis sob acompanhamento e posições legadas e novas reconciliadas. Mantenha responsável e trilha de auditoria para alterações na parametrização.`
    ]
  },
  {
    id: 'reforma-exterior',
    title: 'Importação, exportação e investimentos',
    summary: 'Custo de importação, desoneração das exportações e créditos de investimento.',
    pages: [
      `1. Importação de insumos e equipamentos

A importação pode gerar IBS e CBS mesmo quando o importador não atua habitualmente como contribuinte. Para bens materiais, parta do valor aduaneiro e aplique os acréscimos previstos em lei. Imposto de Importação e outros encargos legalmente incluídos podem compor a base. Não use apenas o valor da fatura comercial. Concilie declaração aduaneira, documentos de entrada e recolhimentos.

Para comparar importado e nacional, some preço, frete, seguro, tributos não recuperáveis, armazenagem e despesas aduaneiras; subtraia créditos recuperáveis, ajustando o custo financeiro. No regime regular, verifique os requisitos de crédito sobre os tributos pagos na importação. Serviços e intangíveis do exterior também exigem análise própria.`,
      `2. Exportação e manutenção de créditos

Exportações são desoneradas de IBS e CBS e, observadas as regras, preservam os créditos das aquisições. A empresa precisa comprovar a exportação; pedido estrangeiro ou moeda estrangeira, por si só, não bastam. Cruze nota fiscal, documentação aduaneira e confirmação da saída. Exportação indireta ou venda com fim específico de exportação exige validar as condições e prazos do tratamento aplicável.

Exemplo: uma fabricante exporta 80% da produção e acumula créditos em compras tributadas. Sem débitos internos suficientes, não trate o saldo como caixa disponível. Monte fluxo de ressarcimento, com documentação, conciliação, responsáveis e simulação do prazo de recebimento.`,
      `3. Máquinas e regimes aduaneiros

Antes de comprar uma linha de produção, compare aquisição nacional, importação, locação e arrendamento. Projete o momento do desembolso e do uso ou ressarcimento dos créditos. Verifique se a operação se enquadra em mecanismo legal de desoneração para bens de capital; não aplique suspensão ou alíquota zero sem validar o enquadramento.

Drawback, Recof, admissão temporária e entreposto são exemplos de regimes que precisam ser cotejados com as regras novas e as condições de cada ato concessório. Controle desde a entrada até a destinação ou exportação, pois descumprir prazos ou condições pode tornar exigíveis tributos antes suspensos.`
    ]
  },
  {
    id: 'reforma-regimes',
    title: 'Regimes setoriais e incentivos industriais',
    summary: 'Imposto Seletivo, Zona Franca de Manaus, benefícios de ICMS e classificação de produtos.',
    pages: [
      `1. Imposto Seletivo: verifique produto e operação

O Imposto Seletivo é federal e incide sobre bens e serviços definidos em lei por prejuízo à saúde ou ao meio ambiente. Entre os grupos previstos estão determinadas bebidas alcoólicas e açucaradas, produtos fumígenos, veículos e bens minerais. Isso não significa que qualquer item do setor esteja sujeito: confira a descrição, a classificação fiscal, as exceções, o fato gerador e a alíquota vigente.

Não trate o IS como crédito de IVA. Se aplicável, apure-o separadamente e analise sua repercussão na base do IBS/CBS nas hipóteses legais. Exemplo: para uma indústria de bebidas, classifique SKU a SKU pela composição e NCM; não use a mesma regra para toda bebida apenas por compartilhar marca ou canal de venda.`,
      `2. Regimes diferenciados e específicos

Regime diferenciado pode reduzir a alíquota de produtos expressamente listados; regime específico pode alterar base, forma de recolhimento e creditamento. Combustíveis, por exemplo, têm disciplina específica. Alimentos, insumos agropecuários e dispositivos médicos exigem consulta às listas e condições legais: descrição comercial ou CNAE não prova enquadramento.

Crie uma ficha por item com descrição técnica, classificação, regra, condições, vigência e evidência. Se dois produtos parecidos tiverem composição ou uso diferentes, valide separadamente. Oriente compras e comercial a revisar o cadastro antes de alterar fórmula, embalagem ou descrição de nota.`,
      `3. Zona Franca de Manaus e incentivos legados

A reforma preserva tratamento próprio para a Zona Franca de Manaus e prevê mecanismos também para Áreas de Livre Comércio, com requisitos distintos. Identifique origem, destino, habilitação, produto, finalidade e prova de ingresso; benefícios não se estendem indiscriminadamente a toda operação na região. Verifique a relação com o IPI e com as regras específicas de IBS e CBS.

Benefícios de ICMS não são simplesmente transferidos para o IBS. A transição prevê compensação por fundo para benefícios onerosos que atendam às condições legais. Inventarie atos concessivos, prazo, contrapartidas, registro e prova de cumprimento. Compare a margem com redução gradual do ICMS sem presumir compensação de todo incentivo.`
    ]
  },
  {
    id: 'reforma-implantacao',
    title: 'Preço, caixa e plano de implantação',
    summary: 'Simulações de margem, split payment, contratos e um plano para colocar a reforma em prática.',
    pages: [
      `1. Refaça a formação de preços

Monte cenários por produto, cliente, canal e ano da transição. Use preço sem IBS/CBS, custos líquidos dos créditos aproveitáveis, perdas, despesas comerciais e tributos não recuperáveis. Para um cliente no regime regular, o crédito pode influenciar a negociação; para consumidor final ou cliente sem crédito, o preço cheio pesa mais.

Exemplo: custo líquido de R$ 700 e outras despesas de R$ 100. Para obter margem de 20% sobre a receita sem IBS/CBS, divida R$ 800 por 0,80: preço-base de R$ 1.000. Com alíquota hipotética combinada de 25%, a nota seria de R$ 1.250, sem outros componentes. Se o cliente só aceitar R$ 1.100 com imposto incluso, a base será R$ 880 nas mesmas hipóteses e a margem cairá a cerca de 9,1%.`,
      `2. Split payment e capital de giro

Split payment é a segregação e o recolhimento de IBS e CBS na liquidação financeira, conforme as modalidades e o cronograma aplicáveis. A parcela do tributo pode deixar de passar pelo caixa da empresa. Não suponha adoção imediata e idêntica para todos os meios de pagamento. Concilie documento fiscal, pagamento, parcela segregada e saldo da apuração.

Modele faturamento parcelado, antecipação de recebíveis, devolução, atraso, desconto e créditos ainda não disponíveis. Uma operação com boa margem contábil pode exigir mais capital de giro se o crédito demorar a virar redução de recolhimento ou ressarcimento. Projete separadamente o fluxo bruto comercial e o dinheiro efetivamente disponível.`,
      `3. Contratos e responsabilidades

Revise cláusulas de preço com ou sem tributos, reajuste, entrega, faturamento, abatimentos, devoluções e obrigações de documentação. Contratos plurianuais precisam indicar como tratar mudança de base, de alíquota ou de benefícios. Verifique a revisão de contratos públicos segundo o regime aplicável, sem transpor automaticamente as regras dos contratos privados.

Divida responsabilidades: fiscal valida regras, compras revê fornecedores, comercial calcula impacto por cliente, TI parametriza e testa, financeiro concilia recebimentos e contabilidade valida saldos. Toda mudança de regra deve ter vigência, teste, responsável e registro de aprovação.`,
      `4. Três etapas para implantação

Diagnóstico: levante operações e incentivos, saneie cadastro, identifique créditos legados e refaça a margem dos principais produtos. Priorize os maiores volumes e as rotas com maior risco fiscal.

Homologação: valide XML e apuração por cenário, rode fechamento paralelo e reconcilie notas, estoque e contas. Teste também situações de erro, reemissão e devoluções. Negocie ajustes nos contratos antes de mudar preço ou faturamento.

Operação: monitore rejeições, créditos pendentes, divergências de caixa e margem real. Revise tabelas fiscais e cronograma conforme atos vigentes. Referências de base: EC 132/2023, LC 214/2025 e LC 227/2026.`
    ]
  },
  {
    id: 'reforma-alimentos',
    title: 'Alimentos e bebidas: da receita ao SKU',
    summary: 'Composição, cesta básica, bebidas e cenários de preço por produto.',
    pages: [
      `1. Classifique o produto, não a fábrica

Uma mesma indústria pode vender itens com tratamento distinto. Separe alimentos da cesta básica, outros produtos com redução prevista e itens sujeitos à regra geral. Valide a descrição e a classificação fiscal em conjunto com os anexos legais. O nome usado no supermercado não é suficiente.

Monte uma ficha de cada SKU: ingredientes, concentração, apresentação, peso, NCM, tratamento validado e data de vigência. Peça ao time de desenvolvimento que sinalize alterações de fórmula antes da primeira nota da nova versão.`,
      `2. Compare duas linhas da mesma fábrica

Uma indústria tem um alimento de saída desonerada e uma bebida cuja incidência precisa ser validada também para o Imposto Seletivo. Não projete os dois itens com a mesma carga. Separe embalagem, logística, descontos e créditos por linha. Num kit promocional, documente os itens e os valores em vez de aplicar automaticamente a regra de um produto ao conjunto.

Projete a margem por canal: uma rede que pode usar créditos negocia com parâmetros diferentes dos de um consumidor final. Mostre preço de nota, receita líquida e custo líquido separadamente.`,
      `3. Exercício: troca de fornecedor

Se a embalagem custa R$ 12 mil e gera R$ 2 mil de crédito aproveitável, o custo líquido é R$ 10 mil. Uma segunda proposta de R$ 10,8 mil sem crédito custa R$ 800 a mais na comparação nominal líquida. Antes de decidir, inclua perdas por embalagem, prazo de entrega e dias para aproveitamento do crédito.

Referência de estudo: LC 214/2025, anexos de alimentos e disciplina do Imposto Seletivo.`
    ]
  },
  {
    id: 'reforma-metal',
    title: 'Metalurgia, máquinas e autopeças',
    summary: 'Sucata, encomendas, ferramentas e investimento em capacidade produtiva.',
    pages: [
      `1. Matéria-prima, sucata e rastreabilidade

Separe compra de aço, compra de sucata, remessa de material de terceiros e venda de aparas próprias. Classifique a natureza da etapa e o vendedor. Não replique automaticamente diferimento ou outros tratamentos históricos do ICMS no IBS e na CBS. Eventuais regras de crédito presumido exigem comprovação das condições e da origem da compra.

Cruze pesagem, lote e nota. Se entram 10 toneladas e saem 8,8 em peças, explique o restante entre aparas recuperáveis, material em processo e perdas. Esse controle permite reconciliar estoque e documentos mesmo quando a sobra é vendida depois.`,
      `2. Ferramental do cliente e industrialização

Uma montadora fornece um molde à fabricante de autopeças. Registre quem tem a propriedade, quem paga o desenvolvimento e em que condições o molde retorna. A nota das peças, a cobrança do desenvolvimento e a movimentação do molde precisam ser analisadas conforme os fatos de cada etapa.

Se a fabricante contrata um terceiro para a pintura, a documentação deve mostrar de quem são as peças e os insumos, quem contrata o serviço e onde ocorre a entrega. Monte testes com retorno parcial, refugo e envio direto à linha de montagem.`,
      `3. Investimento: compre capacidade, não só a máquina

Compare duas alternativas por peças boas por hora, manutenção, consumo e tempo parado. Uma máquina de R$ 300 mil com R$ 50 mil de crédito recuperável tem custo fiscal líquido ilustrativo de R$ 250 mil, mas o desembolso inicial pode chegar a R$ 300 mil. Estime a diferença entre essas datas no fluxo de caixa.

Entregável do estudo: planilha com custo unitário antes e depois, capacidade mínima para justificar a aquisição e cenário de atraso no aproveitamento de créditos.`
    ]
  },
  {
    id: 'reforma-textil',
    title: 'Têxtil, confecção e canais de venda',
    summary: 'Facção, insumos, lojas próprias, marketplaces e trocas.',
    pages: [
      `1. Da fibra à peça pronta

Desenhe a cadeia de fio, tecido, tingimento, corte, costura e acabamento. Diferencie a compra de um produto pronto da contratação de uma etapa industrial sobre bens próprios. Nas remessas a facções, controle lotes, terceiros, sobras e devoluções. Valide o documento e a remuneração de cada participante.

Em uma ordem de 300 peças, acompanhe quantas foram aprovadas, quantas precisam de retrabalho e quanto tecido sobrou. Não confunda o retorno de material do encomendante com um novo fornecimento de tecido pelo contratado.`,
      `2. Atacado, loja e marketplace

Identifique o vendedor na nota e o recebedor do pagamento em cada canal. Num marketplace, separe receita da mercadoria, comissão da plataforma e frete. Observe que o repasse líquido da plataforma não é automaticamente a base fiscal da venda. Diferencie descontos pagos pelo lojista dos subsidiados pelo canal.

Exemplo gerencial: venda por R$ 200, comissão de R$ 22, frete subsidiado pelo vendedor de R$ 13 e custo líquido de R$ 85 deixam R$ 80 antes dos demais tributos e despesas. Essa conta ajuda a comparar canais, mas não substitui a determinação legal da base.`,
      `3. Troca no balcão e devolução online

Quando uma compra volta, identifique se houve troca sem reembolso, devolução com estorno ou cancelamento antes da circulação. Vincule a ocorrência ao pedido, ao documento original e ao evento financeiro correspondente. Na troca por outro modelo, documente separadamente os movimentos que o procedimento fiscal exigir.

Teste uma compra de três peças com devolução de uma e desconto aplicado ao pedido inteiro. A empresa precisa identificar o valor atribuível à peça devolvida e fechar corretamente estoque, nota e reembolso.`
    ]
  },
  {
    id: 'reforma-logistica',
    title: 'Fretes, depósitos e entregas industriais',
    summary: 'Custos de transporte, destino, centros de distribuição e provas de entrega.',
    pages: [
      `1. Quem contrata o frete?

Em cada venda, registre quem contrata o transportador, quem recebe o documento e se o frete é cobrado pela fábrica como parte da operação. Frete incluído no fornecimento e serviço de transporte contratado separadamente precisam ser analisados nos respectivos documentos. Não use apenas a sigla comercial do contrato para decidir a base ou o crédito.

Exemplo: em uma venda de R$ 30 mil com R$ 2 mil cobrados pelo fornecedor como parte da entrega, o fiscal deve verificar a inclusão desses R$ 2 mil na base. Se o comprador contrata diretamente a transportadora, examine a contratação como evento separado, sem duplicar a cobrança.`,
      `2. Centros de distribuição e entregas diretas

Mapeie saída de fábrica, trânsito, armazenagem e entrega efetiva. Uma transferência entre filiais e uma venda de uma empresa para outra do mesmo grupo não são a mesma operação. Armazém de terceiros também não é automaticamente estabelecimento do fabricante: registre a posse e a titularidade dos bens.

Teste faturamento para um endereço com entrega em outro, devolução direta ao centro de distribuição e pedido despachado em dois lotes. Compare a identificação do destino no cadastro, no XML e na prova de entrega.`,
      `3. Conciliação de transporte

Vincule a NF-e aos documentos de transporte aplicáveis, ao pedido e ao comprovante de entrega. Extraia diferenças de quantidade e de valor, fretes repetidos e serviços autorizados que não foram pagos. Investigue a causa antes de apropriar um crédito ausente ou corrigir o destino.

Exercício: selecione dez entregas reais, sendo três com ocorrência, e reconstrua a jornada de cada uma. Mantenha no controle o documento, o responsável e a próxima ação.`
    ]
  },
  {
    id: 'reforma-devolucoes',
    title: 'Devoluções, garantias e ajustes de notas',
    summary: 'Primeira venda, retorno físico, abatimento e operações na virada de regime.',
    pages: [
      `1. Separe os eventos antes de emitir

Uma devolução física não é o mesmo que cancelar uma operação nem que conceder um abatimento sem receber o produto. Classifique o motivo e a cronologia. Determine quais documentos e eventos são admitidos para o caso pela regulamentação e pela versão vigente da nota técnica. Em garantia, separe remessa para reparo, retorno e eventual substituição.

Ao receber uma peça avariada, preserve o vínculo com a nota de venda e a ordem de assistência. Confirme se houve reembolso e se a peça volta ao estoque, fica em quarentena ou vira perda.`,
      `2. Exercício: devolução parcial

Uma nota vende 20 unidades por R$ 200 de base cada, sem desconto nem frete. O cliente devolve 5. O valor-base proporcional é R$ 1.000. Isso não significa emitir a devolução pela alíquota de uma venda nova: confirme a vinculação e os valores fiscais que devem ser ajustados conforme o documento original e as regras aplicáveis.

Registre separadamente o movimento de estoque, o crédito financeiro e o reflexo tributário. Se um desses controles não fechar, pare a conciliação para identificar divergência de quantidade, arredondamento ou duplicidade.`,
      `3. Operações que atravessam a transição

Uma venda pode ocorrer sob uma regra e ser devolvida depois da entrada em vigor de outra. Guarde XML, itens, tributos e eventos da operação original. Não deixe o ERP preencher automaticamente a tributação de hoje sem considerar o histórico. Homologue notas de débito e crédito, quando cabíveis, e reprocessamento sem duplicidade.

Referência de estudo: orientações da Receita Federal sobre NF-e divulgadas em 4 de dezembro de 2026, que tratam também de ajustes e operações anteriores à vigência de IBS e CBS.`
    ]
  },
  {
    id: 'reforma-apuracao',
    title: 'Apuração assistida, auditoria e indicadores',
    summary: 'Como conferir débitos e créditos, organizar evidências e acompanhar o fechamento.',
    pages: [
      `1. Concilie três visões da mesma operação

Compare a visão fiscal (documentos e eventos), a financeira (pagamento e recebimento) e a contábil (razão e estoque). A apuração assistida usa dados fiscais para apresentar valores a conferir; não substitui o controle interno. Separe IBS e CBS e preserve a competência e o motivo de cada ajuste.

Comece pelas chaves de documentos: se um lançamento não possui nota encontrada, classifique se a causa é integração, erro de cadastro, documento inexistente ou evento ainda não processado. Nunca recrie automaticamente um lançamento para fazer o total bater.`,
      `2. Exercício com crédito pendente

No fechamento, o ERP mostra CBS a débito de R$ 18 mil e créditos estimados de R$ 14 mil. A apuração reconhece por ora R$ 11 mil em créditos. Mantidas as outras hipóteses, o saldo ilustrativo reconhecido é R$ 7 mil, não R$ 4 mil. Localize os R$ 3 mil de diferença por documento, verifique os requisitos e acompanhe a disponibilidade.

Faça a mesma análise em separado para o IBS. Uma divergência de prazo tem tratamento gerencial diferente de uma divergência definitiva de enquadramento.`,
      `3. Indicadores úteis para a fábrica

Acompanhe percentual de notas rejeitadas, saldo de crédito ainda não disponível, prazo de regularização, margem líquida por produto e diferenças entre apuração e contabilidade. Use metas internas e investigue evolução, em vez de comparar filiais sem ajustar pelo perfil das operações.

Monte um dossiê por competência: extrações utilizadas, explicação das diferenças, responsável, evidência de resolução e validação final. Referências de estudo: LC 214/2025, LC 227/2026 e orientações da Receita Federal e do CGIBS sobre apuração e documentos fiscais.`
    ]
  }
];
