# ROM combinada Sonic 3 & Knuckles: como obter, como se comporta e como identificar

Dono: Pesquisador Tecnico Mega Drive. Rodada 2, tarefas T1 (B-34), T2 (B-35) e T3 (pré-cadastro do
B-16) de `docs/KICKOFF.md:125-144`. Acessos em 2026-10-12. Status: entregue para revisão.

Regras seguidas nesta pesquisa: nenhum site de download de ROM foi aberto nem é citado; nenhuma ROM,
trecho de ROM ou dado do jogo foi baixado; a disassembly foi lida só em arquivos `.asm`, `.md` e
`.lua` pela API do GitHub, sem gravar cópia (ADR-0010); páginas de wiki arquivadas e as leis foram
baixadas para diretórios novos marcados como não confiáveis no scratchpad da sessão, e nada foi
executado. Os números deste documento são metadados públicos (tamanho, campos de cabeçalho, hashes).

## Convenções

- Fato seguido de [fonte](url) (acesso 2026-10-12).
- `[dedução]`: inferência minha a partir das fontes citadas. `[fonte antiga: AAAA-MM]`: fonte com
  mais de 12 meses. `[terceiros]`: blog, fórum, agregador, imprensa ou documento comunitário.
  `[data da fonte desconhecida]`: a página não mostra data.
- **Base legal: não é parecer jurídico.** A seção 1.3 lista o texto das leis e dos contratos para
  orientar a conversa do Rodolfo com quem puder dar parecer; ela não diz o que é permitido no caso
  concreto.
- Código-fonte citado por permalink com SHA fixo: skdisasm `73de97c` (o mesmo dos outros documentos
  de pesquisa), Sonic 3 A.I.R. `de0fd6a` (commit de 2026-09-20, licença GPL-3.0 conferida via
  `gh api`), Sanni Cart Reader `b62b8db` (último commit do arquivo `MD.ino`, 2025-12-19, licença
  GPL-3.0).

## Sumário

1. **T1, formas legais no Brasil hoje.** Não há loja oficial vendendo a ROM do Mega Drive.
   - A versão da Steam saiu de venda: as páginas do Sonic 3 & Knuckles e da coletânea SEGA Mega
     Drive & Genesis Classics dizem "no longer available on the Steam store". Quem comprou antes
     continua podendo baixar e instalar, inclusive no macOS.
   - Para quem não tem a compra na Steam, sobram os cartuchos originais (mercado de usados) lidos
     por um leitor de cartucho. A base legal brasileira citada é a cópia de salvaguarda da Lei
     9.609/1998, art. 6º, I (não é parecer jurídico).
   - Coletâneas antigas em console exigem console modificado para extrair o arquivo, o que esbarra
     no art. 107 da Lei 9.610/1998. O Sonic Origins, à venda, é uma remasterização e não entrega a
     ROM.
2. **Em que forma o arquivo chega.** Steam e o leitor Sanni: um arquivo único de 4 MiB (S&K seguido
   do Sonic 3). Leitores que leem um cartucho por vez: dois arquivos de 2 MiB. As duas formas viram
   a mesma imagem canônica juntando S&K e Sonic 3 nessa ordem.
3. **T2, Angel Island no jogo combinado.** No S3&K, o layout, a colisão, a música da zona e as
   rotinas de fundo da Angel Island vêm da metade Sonic 3; o motor do jogador, as posições de
   objetos e anéis (outras versões), os sprites do Sonic e as músicas de mini-chefe, Knuckles,
   invencibilidade e vida extra vêm da metade S&K. A referência de paridade (JOG-09, JOG-10) tem de
   ser o S3&K, não o Sonic 3 sozinho.
4. **T3, identificação.** Tamanho exato de 4.194.304 bytes; série e checksum em cada metade;
   SHA-1 de cada metade contra hashes públicos. Achado verificado por cálculo: os três dumps
   regionais do Sonic 3 diferem só no byte de região ($1F0), então os endereços de dados são os
   mesmos nas três versões, e o dump combinado público é S&K + Sonic 3 (EUA).
5. **Recomendação para o carregador:** suportar primeiro a imagem única de 4 MiB, que já é a forma
   canônica, e logo em seguida os dois arquivos de cartucho, juntados na ordem S&K e Sonic 3. Para
   o Rodolfo: primeiro conferir a biblioteca da Steam; se não tiver, cartuchos originais com leitor
   (seção 1.4).

## 1. T1: formas legais de conseguir a cópia no Brasil

### 1.1 O que o produto precisa

- O jogo combinado é o cartucho do Sonic & Knuckles com o do Sonic 3 encaixado: a ROM do S&K
  ocupa $000000-$1FFFFF e os 2 MB de cima do cartucho encaixado aparecem em $200000-$3FFFFF
  [plutiedev, Sonic & Knuckles lock-on](https://plutiedev.com/lockon) (acesso 2026-10-12)
  [data da fonte desconhecida].
- A skdisasm descreve a montagem do S&K "relying on an appended Sonic 3 ROM", ou seja, a ROM do
  Sonic 3 anexada depois da do S&K
  ([README.md L29-L35](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L29-L35),
  acesso 2026-10-12). A imagem combinada de 4 MiB é essa concatenação [dedução; confirmada por
  hash na seção 3.2].
- O Sonic 3 A.I.R. exige exatamente um arquivo de `size=0x400000` chamado
  `Sonic_Knuckles_wSonic3.bin`, o da versão Steam
  ([oxygenproject.json L7-L20](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/oxygenproject.json#L7-L20),
  acesso 2026-10-12).

### 1.2 Formas avaliadas

| Forma | O que se compra ou se usa | À venda em 2026-10-12? | Como o arquivo chega | Como o usuário obtém | Hash público | Avaliação |
|---|---|---|---|---|---|---|
| A. Steam | Sonic 3 & Knuckles (app 71162) ou a coletânea SEGA Mega Drive & Genesis Classics (app 34270) | Não: as duas páginas dizem "no longer available on the Steam store" ([app 71162](https://store.steampowered.com/app/71162/Sonic_3__Knuckles/), [app 34270](https://store.steampowered.com/app/34270/SEGA_Mega_Drive_and_Genesis_Classics/), acesso 2026-10-12). Quem já comprou continua podendo baixar, instalar e abrir: "Retired games will remain in players' Steam libraries" ([Steamworks, Removing a product](https://partner.steamgames.com/doc/store/retire_app), acesso 2026-10-12) | Um arquivo de 4 MiB, `Sonic_Knuckles_wSonic3.bin`, na pasta `Sega Classics/uncompressed ROMs` da biblioteca da Steam; no macOS, em `~/Library/Application Support/Steam/SteamApps/common/Sega Classics/uncompressed ROMs/` ([PlatformFunctions.cpp L379-L404](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/platform/PlatformFunctions.cpp#L379-L404); [SetupViewController.m L38-L41](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/build/_xcode/sonic3air_MacApp/SetupViewController.m#L38-L41), acesso 2026-10-12) | Instalar pela Steam no Mac (a página lista macOS nos requisitos) e escolher o arquivo no carregador | O A.I.R. publica um hash próprio (seção 3.3); SHA-1 do arquivo da Steam não achado em fonte oficial | **Melhor via se o Rodolfo já tiver a compra.** Não dá para comprar de novo |
| B. Cartuchos originais com leitor | Cartuchos usados do Sonic 3 e do Sonic & Knuckles, mais um leitor de cartucho USB | Os cartuchos saíram em 1994 e só existem no mercado de usados [dedução]. Leitores: Retrode 2, preço sugerido de EUR 65 / USD 85, "available from our friends at DragonBox" ([Retrode, About the Retrode2](https://www.retrode.com/en/?p=49), acesso 2026-10-12) [data da fonte desconhecida]; Sanni Cart Reader, projeto aberto, com suporte a "Sega Mega Drive/Genesis" ([README](https://github.com/sanni/cartreader), acesso 2026-10-12) | Retrode: "Driverless operation on any USB host, under any OS" e "Load ROM into the emulator" (mesma página); se ele lê o par encaixado não está documentado, então o esperado são dois arquivos de 2 MiB [dedução]. Sanni: o firmware tem um modo para S&K com Sonic 3 encaixado, que detecta o par, nomeia o arquivo `SnK_SONIC3` e, depois de ler o S&K, continua lendo o cartucho encaixado a partir de $200000 ([MD.ino L118-L130, L1053-L1107, L1282-L1306, L1596-L1606](https://github.com/sanni/cartreader/blob/b62b8db6319a494c907f6f1699a673e0699c304c/Cart_Reader/MD.ino#L1053-L1107), acesso 2026-10-12); o resultado é um arquivo único de 4 MiB [dedução pela leitura do código] | O próprio Rodolfo lê os cartuchos dele no Mac | Sim: hash de cada cartucho e do par S&K + Sonic 3 (EUA) (seção 3.2) | **Via principal se não houver compra na Steam.** O hash também revela cartucho pirata (seção 3.2) |
| C. Coletâneas antigas em console | Sonic Mega Collection (GameCube), Mega Collection Plus, Sonic's Ultimate Genesis Collection (PS3, Xbox 360), Virtual Console do Wii, Sonic Classic Collection (DS), Sega Mega Drive Classic Collection Vol. 3 e Gold, Sonic PC Collection | Fora de linha; a lista de relançamentos está na [Sonic Retro, S3&K](https://web.archive.org/web/20250304232052/https://info.sonicretro.org/Sonic_the_Hedgehog_3_%26_Knuckles) (acesso 2026-10-12) [fonte antiga: cópia de 2025-03] | Arquivos em formatos próprios dentro do disco ou da memória do console | O documento de "legal alternatives" ligado pelo site oficial do A.I.R. descreve extração com "a modified Wii", "PS3hen", CFW e ferramentas de terceiros, e diz que em parte dos casos não se sabe extrair ([sonic3air.org](https://sonic3air.org/) leva ao [documento](https://docs.google.com/document/d/1oSud8dJHvdfrYbkGCfllAOp3JuTks7z4K5SwtVkXkx0/edit), acesso 2026-10-12) [terceiros] [data da fonte desconhecida] | Não avaliado | **Não recomendado:** exige desbloquear console e rodar ferramenta de terceiros, o que toca o art. 107 da Lei 9.610 (seção 1.3) e a regra 3 do projeto |
| D. Sonic Origins e Origins Plus | Coletânea à venda na Steam (Windows), PlayStation, Xbox, Switch e Epic | Sim: R$ 157,99 (Origins) e R$ 209,99 (Plus), com promoção até 15 de outubro ([Steam, app 1794960](https://store.steampowered.com/app/1794960/Sonic_Origins/), acesso 2026-10-12) | A Sega descreve os jogos como "digitally remastered", com Classic Mode e Anniversary Mode ([SEGA, comunicado de 2022-06-23](https://www.sega.co.jp/en/release/220623_1.html), acesso 2026-10-12) [fonte antiga: 2022-06]; nenhuma página oficial fala em ROM do Mega Drive | Não se aplica | Não | **Não serve:** remasterização, sem a ROM que o produto lê [dedução a partir da descrição oficial] |
| E. Mega Drive relançado pela Tectoy | Console com 22 jogos na memória e entrada de cartucho | Anunciado em 2016 com Sonic 3 entre os 22 jogos embutidos; o Sonic & Knuckles não aparece na lista ([Hardware.com.br](https://www.hardware.com.br/noticias/tectoy-anuncia-retorno-do-mega-drive-com-design-original-entrada-para-cartucho-22-jogos-na-memoria/), acesso 2026-10-12) [terceiros] [fonte antiga: 2016-10] | Jogo dentro da memória do console | O documento do A.I.R. cita um "TecToy Sega Genesis 3" que tem o Sonic 3 sem o S&K e exige aparelho modificado (mesmo documento da linha C) [terceiros] | Não | **Não serve:** falta o S&K e a extração exige modificar o aparelho |

Data da retirada da Steam: 20 de maio de 2022, junto com Sonic 1 e Sonic 2, segundo a lista por
loja do Sonic Channel da Sega do Japão citada pela
[Segabits](https://segabits.com/?p=77445) (artigo de 2022-04-26, acesso 2026-10-12) [terceiros]
[fonte antiga: 2022-04]. O FAQ oficial do A.I.R. responde "The Sonic 3 & Knuckles Steam ROM is not
available for purchase any more, what now?" com "Unfortunately, there's no easy answer to that" e
sugere conferir se a pessoa já tem o jogo dentro da SEGA Mega Drive & Genesis Classics
([sonic3air.org](https://sonic3air.org/), acesso 2026-10-12) [data da fonte desconhecida].

### 1.3 Base legal brasileira e contratos (não é parecer jurídico)

O que os textos dizem:

- **Lei do Software (Lei 9.609/1998).**
  - Art. 2º: programa de computador tem a proteção "conferido às obras literárias pela legislação
    de direitos autorais".
  - Art. 6º, I: não ofende os direitos do titular "a reprodução, em um só exemplar, de cópia
    legitimamente adquirida, desde que se destine à cópia de salvaguarda ou armazenamento
    eletrônico, hipótese em que o exemplar original servirá de salvaguarda".
  - Art. 9º: "O uso de programa de computador no País será objeto de contrato de licença"; sem
    contrato, "o documento fiscal relativo à aquisição ou licenciamento de cópia servirá para
    comprovação da regularidade do seu uso".
  - Art. 12: pena para quem viola direitos de autor de programa; a pena maior vale para reprodução
    "para fins de comércio".
  - Fonte: [Planalto, Lei 9.609](https://www.planalto.gov.br/ccivil_03/leis/l9609.htm) (acesso
    2026-10-12).
- **Lei de Direitos Autorais (Lei 9.610/1998).**
  - Art. 7º, XII e § 1º: programas de computador são obra protegida, "objeto de legislação
    específica".
  - Art. 107, I: responde por perdas e danos quem "alterar, suprimir, modificar ou inutilizar, de
    qualquer maneira, dispositivos técnicos introduzidos nos exemplares das obras e produções
    protegidas para evitar ou restringir sua cópia".
  - Fonte: [Planalto, Lei 9.610](https://www.planalto.gov.br/ccivil_03/leis/l9610.htm) (acesso
    2026-10-12).
- **Contrato da Steam (Steam Subscriber Agreement, atualizado em 2026-09-10).**
  - Seção 2.A: licença "non-exclusive", para uso pessoal e não comercial.
  - Seção 2.G: proíbe copiar, reproduzir ou fazer engenharia reversa do conteúdo, salvo quando o
    contrato ou a lei aplicável permitir.
  - Seção 1.B: cada jogo pode ter termos próprios.
  - Fonte: [Steam Subscriber Agreement](https://store.steampowered.com/subscriber_agreement/)
    (acesso 2026-10-12).

O que eu deduzo, para levar a quem der parecer [dedução]:

- **Cartucho.** A leitura do cartucho original do próprio Rodolfo, guardada como um único exemplar
  e com o cartucho como salvaguarda, é o caso que mais se parece com o art. 6º, I. O leitor USB lê o
  cartucho sem desbloquear console nem remover proteção, segundo as páginas dos leitores citadas.
- **Steam.** O arquivo já fica no disco do comprador, sem extração. Usá-lo num programa que não é o
  da Sega depende de como as seções 1.B, 2.A e 2.G do contrato se aplicam. Não sei se a exceção
  "salvo quando a lei aplicável permitir" cobre esse uso.
- **Console modificado.** A extração de coletâneas em console modificado tem o risco extra do
  art. 107.
- **Arte e música.** O jogo também tem arte e música; se a exceção de salvaguarda da Lei 9.609
  alcança esses dados embutidos na ROM é pergunta para advogado.
- **O que não muda.** Em todos os casos o produto continua só lendo a cópia do próprio usuário,
  localmente (regra 1, `docs/BRIEF.md:69-79`).

### 1.4 Recomendação ao Rodolfo (B-00)

1. **Conferir a biblioteca da Steam.** Procurar "Sonic 3 & Knuckles" ou a "SEGA Mega Drive &
   Genesis Classics" na conta dele. Se estiver lá, instalar no Mac e usar o arquivo de 4 MiB.
   É a via mais rápida e não exige comprar nada.
2. **Sem a compra na Steam: cartuchos originais com leitor.**
   - Comprar os dois cartuchos usados e um leitor.
   - O leitor que grava a imagem combinada num só arquivo é o Sanni. O Retrode não precisa de
     instalação de software, mas deve gerar dois arquivos.
   - Comprar e ligar um aparelho é decisão do Rodolfo. Se o leitor exigir gravar firmware ou
     instalar programa no Mac, vale a regra 3 do projeto (aprovação antes de instalar).
3. **Nunca:** site de download de ROM, nem extração de coletânea em console modificado.
4. **Depois de obter a cópia:** calcular o SHA-1 localmente e registrar só o hash (B-00), comparando
   com a seção 3.

### 1.5 Recomendação ao carregador (B-16): qual forma suportar primeiro

**Primeiro a imagem única de 4 MiB, e logo em seguida os dois arquivos de cartucho.** Motivos:

- A imagem única é a forma da Steam e do leitor Sanni.
- Ela já é a forma canônica que o resto do produto usa: S&K em $000000, Sonic 3 em $200000
  [dedução].
- Os dois arquivos de cartucho viram a mesma imagem juntando S&K e Sonic 3 nessa ordem
  (README da skdisasm acima). Por isso a segunda forma é só um passo antes da validação, de custo
  pequeno [dedução].
- Se a cópia do Rodolfo vier em dois arquivos, a ordem se inverte sem custo, porque a validação é a
  mesma (seção 3.4).

## 2. T2: zonas do Sonic 3 dentro do jogo combinado

### 2.1 O que as fontes dizem do jogo combinado

A [Sonic Retro, S3&K](https://web.archive.org/web/20250304232052/https://info.sonicretro.org/Sonic_the_Hedgehog_3_%26_Knuckles)
(acesso 2026-10-12) [fonte antiga: cópia de 2025-03] lista as diferenças ao jogar os dois
combinados:

- **Personagens.** Knuckles é jogável nas fases do Sonic 3, e as fases do Knuckles diferem das do
  Sonic e do Tails "in most cases".
- **Progressão.** Todas as fases dos dois jogos ficam acessíveis, "starting from Sonic 3". O jogo
  segue direto para as fases do S&K, e o chefe final do Sonic 3 é omitido para Sonic e Tails.
- **Save.** São 8 espaços em vez de 6, gravados na FRAM do cartucho do Sonic 3.
- **Música.** As músicas que diferiam entre os dois jogos tocam na versão do S&K: tela de título,
  vida extra, invencibilidade, mini-chefe, tema do Knuckles e créditos.
- **Objetos.** Há "slight differences in object placement in some of the Sonic 3 Zones (Launch
  Base especially)".

### 2.2 Angel Island: de onde vem cada parte no S3&K (disassembly)

Leitura minha dos arquivos de montagem; cada linha aponta o arquivo e a linha.

| Parte | Sonic 3 sozinho (`s3.asm`) | S3&K (`sonic3k.asm`, montado com o Sonic 3 anexado) | Diferença |
|---|---|---|---|
| Layout dos atos 1 e 2 | Inclui `Levels/AIZ/Layout/1.bin` e `2.bin` ([s3.asm L117566-L117570](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/s3.asm#L117566-L117570)) | Não inclui layout da Angel Island; a tabela do lock-on reserva `Layout_AIZ1` ($84C bytes) e `Layout_AIZ2` ($D66) dentro da metade Sonic 3 ([LockOn Pointers.asm L221-L222](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Lockon%20S3/LockOn%20Pointers.asm#L221-L222)) | Nenhuma: o S3&K lê o layout da metade Sonic 3. $84C = 2.124 bytes, o tamanho de `Layout/1.bin` na árvore do commit [dedução] |
| Colisão | Um só arquivo por ato (`Levels/AIZ/Collision/1.bin` e `2.bin`, 3.072 bytes cada, árvore do commit) | `Solid_AIZ1` e `Solid_AIZ2` ($C00 bytes cada) na metade Sonic 3 ([LockOn Pointers.asm L204-L205](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Lockon%20S3/LockOn%20Pointers.asm#L204-L205)) | Nenhuma nos dados [dedução: $C00 = 3.072] |
| Posição de objetos | `Object Pos/1-S3.bin` e `2-S3.bin` ([s3.asm L116680-L116684](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/s3.asm#L116680-L116684)) | `Object Pos/1.bin` e `2.bin`, incluídos sem condição na própria ROM do S&K ([sonic3k.asm L202713-L202717](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L202713-L202717)) | Arquivos diferentes: 906 contra 924 bytes no ato 1, 4.494 contra 4.512 no ato 2. Com 6 bytes por objeto, são 3 objetos a mais por ato no S3&K [dedução] |
| Posição de anéis | `Ring Pos/1-S3.bin` e `2-S3.bin` ([s3.asm L116686-L116690](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/s3.asm#L116686-L116690)) | `Ring Pos/1.bin` e `2.bin` na ROM do S&K ([sonic3k.asm L202719-L202723](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L202719-L202723)) | Arquivos diferentes: 424 contra 422 bytes no ato 1, 1.244 contra 1.230 no ato 2 (árvore do commit) |
| Rotinas de fundo e abertura (deformação, árvore, fogo) e mapeamentos dos objetos da zona | No próprio `s3.asm` | Reservadas na metade Sonic 3 (`AIZ1_Deform`, `AIZ1_IntroDeform`, `AIZ1_FireRise`, `AIZ2_Deform`, `Map_AIZ*` e outras) ([LockOn Pointers.asm L41-L88, L134-L154](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Lockon%20S3/LockOn%20Pointers.asm#L134-L154)) | O S3&K usa essas partes da metade Sonic 3 [dedução: os rótulos marcam endereços dentro da ROM anexada] |
| Cipó (Ride Vine) | `Map - Ride Vine S3.asm` ([s3.asm L38874](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/s3.asm#L38874)) | `Map - (&MHZ) Ride Vine.asm` ([sonic3k.asm L47535](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L47535)) | Mapeamentos diferentes |
| Sprites do Sonic | `Map`, `DPLC` e `Anim - Sonic S3.asm` ([s3.asm L22612](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/s3.asm#L22612), [L118415-L118417](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/s3.asm#L118415-L118417)) | `Map`, `DPLC` e `Anim - Sonic.asm` ([sonic3k.asm L25246](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L25246), [L201541-L201543](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L201541-L201543)) | Arquivos diferentes (mapeamentos de 50.046 contra 57.430 bytes de fonte; árvore do commit). Os quadros desenhados do Sonic podem diferir [dedução] |
| Motor do jogador (física, colisão, câmera) | Código do `s3.asm` | Código do `sonic3k.asm`, na metade S&K | Não comparei rotina a rotina (pergunta 4) |
| Música da zona | `Snd_AIZ1` e `Snd_AIZ2` no `s3.asm` | Reservadas na metade Sonic 3 ([LockOn Pointers.asm L315-L316](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Lockon%20S3/LockOn%20Pointers.asm#L315-L316)) | Mesma música [dedução] |
| Mini-chefe, tema do Knuckles, invencibilidade, vida extra | Versões "(Sonic 3)" ([s3.asm L118053](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/s3.asm#L118053)) | Versões "(Sonic & Knuckles)" ([sonic3k.asm L201273, L201302, L201308, L201310](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L201302-L201310)); fora do driver do Sonic 3, as duas entradas de mini-chefe apontam para a versão do S&K ([Z80 Sound Driver.asm L2841-L2860](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Sound/Z80%20Sound%20Driver.asm#L2841-L2860)) | Diferentes, como diz a Sonic Retro. No ato 1 aparecem o Knuckles e o mini-chefe [dedução a partir dos mapeamentos `Map_AIZMiniboss` e da abertura] |

Acesso de todos os links da tabela: 2026-10-12. Tamanhos de arquivo vêm da árvore do commit
`73de97c` lida por `gh api .../git/trees` (só metadados, nenhum arquivo binário baixado).

### 2.3 O que isso muda na referência de paridade (JOG-09, JOG-10)

**Respostas às perguntas da seção 10 do PRODUCT:**

- **A ROM combinada contém as zonas do Sonic 3?** Sim: a segunda metade é a ROM do Sonic 3 inteira
  (seção 3.2). O S3&K usa dela o layout, a colisão, a música e parte do código das zonas.
- **Dá para jogar só o Sonic 3 a partir dela?** Não como modo do jogo. O S3&K começa no Sonic 3 e
  segue para o S&K (Sonic Retro, seção 2.1). Já um emulador que carregue só a segunda metade roda o
  Sonic 3 sozinho, porque ela é o cartucho inteiro [dedução].

**Recomendações:**

1. **A referência é o S3&K.** O JOG-10 pede "Angel Island Zone ato 1 com Sonic", e o Rodolfo vai
   ter a ROM combinada (D-P2). Então os replays e os gabaritos do JOG-09 devem ser gravados no
   S3&K, escolhendo jogar só com o Sonic. Comparar com o Sonic 3 sozinho daria diferença esperada
   em objetos, anéis, sprites do Sonic e músicas [dedução].
2. **Especificações (Analista de Disassembly).**
   - O comportamento de referência está no `sonic3k.asm` (motor, objetos, anéis, sprites).
   - As partes da zona que ficam na metade Sonic 3 (layout, colisão, fundo, mapeamentos) são as
     marcadas na `LockOn Pointers.asm`.
   - Quem especificar uma rotina da metade Sonic 3 lê a definição no `s3.asm` e confere que ela
     não tem versão própria no `sonic3k.asm` [dedução].
   - Os arquivos com sufixo `-S3` e `S3` são do Sonic 3 sozinho e não entram na referência.
3. **Som do M2.1.**
   - A música da Angel Island é a mesma nos dois.
   - O tema do Knuckles e o do mini-chefe do ato 1 seguem a versão do S&K.
   - Quem especificar o tocador de música lê o driver montado no `sonic3k.asm`, não o do `s3.asm`
     [dedução].
4. **M3.1 (seis zonas do Sonic 3).**
   - No S3&K, Sonic e Tails pulam o chefe final da Launch Base (Sonic Retro, seção 2.1).
   - A Gerente de Projeto deve decidir se o escopo "chefes" do M3.1 segue o S3&K. Fica como
     pergunta 5.

## 3. T3: identificação da imagem combinada (pré-cadastro do B-16)

### 3.1 Cabeçalhos das duas metades

Valores das tabelas "ROM header" da Sega Retro
([Sonic 3](https://web.archive.org/web/20241219082847/https://segaretro.org/Sonic_the_Hedgehog_3/Technical_information),
[Sonic & Knuckles](https://web.archive.org/web/20250415220445/https://segaretro.org/Sonic_%26_Knuckles/Technical_information),
acesso 2026-10-12) [fonte antiga: cópias de 2024-12 e 2025-04]. O formato dos campos está em
`sonic3-internals.md`, seção 1.

| Campo | Metade S&K (em $000000) | Metade Sonic 3 (em $200000) |
|---|---|---|
| Sistema ($100) | "SEGA GENESIS" | "SEGA GENESIS" |
| Série ($180) | "GM MK-1563 -00" | "GM MK-1079 -00" |
| Checksum do cabeçalho ($18E) | $DFB3 | $A8F2 nas três versões regionais |
| Fim da ROM ($1A4) | $1FFFFF | $1FFFFF |
| Memória extra ($1B0) | Sem save próprio; campo "RO" de ROM extra (`sonic3-internals.md`, seção 1) | "RA" $F8, $200001-$2003FF (FRAM) |
| Região ($1F0) | "JUE" | "J", "U" ou "E", conforme a versão |

- Confirmação independente da série e do checksum do S&K: o firmware do Sanni reconhece o S&K por
  "GM MK-1563 -00" com checksum $DFB3 e o Sonic 3 encaixado por "GM MK-1079 -00"
  ([MD.ino L1053-L1100](https://github.com/sanni/cartreader/blob/b62b8db6319a494c907f6f1699a673e0699c304c/Cart_Reader/MD.ino#L1053-L1100),
  acesso 2026-10-12).
- Na imagem combinada, os campos da metade Sonic 3 ficam deslocados de $200000 (série em $200180,
  região em $2001F0) [dedução pelo mapa do lock-on]. A rotina do S&K que detecta o cartucho
  encaixado lê exatamente o cabeçalho em $200100 e a série em $200180 (`sonic3-internals.md`,
  seção 3).
- O checksum de cada metade é a soma das palavras de $200 até o fim dela, conferida separadamente
  [dedução a partir da regra do cabeçalho em `sonic3-internals.md`, seção 1].

### 3.2 Hashes públicos

| Arquivo | Tamanho | CRC32 | MD5 | SHA-1 | Fonte |
|---|---|---|---|---|---|
| Sonic & Knuckles (cartucho) | 2 MiB | `0658f691` | `4ea493ea4e9f6c9ebfccbdb15110367e` | `88d6499d874dcb5721ff58d76fe1b9af811192e3` | Sega Retro (S&K); MD5 também em [chkbitperfect.lua L36](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/build_tools/chkbitperfect.lua#L36) |
| Sonic 3, cartucho EUA | 2 MiB | `9bc192ce` | `d724ea4dd417fe330c9dcfd955c596b2` | `75e9c4705259d84112b3e697a6c00a0813d47d71` | Sega Retro (Sonic 3); MD5 também em [chkbitperfect.lua L30](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/build_tools/chkbitperfect.lua#L30) |
| Sonic 3, cartucho Japão | 2 MiB | `f4951d1f` | `eaa77c15fbb36099ee6e6d6015ded368` | `7b98b21b7274233e962132bc22a7ccdf548c0ddb` | Sega Retro (Sonic 3) |
| Sonic 3, cartucho Europa | 2 MiB | `6a632503` | `ab74fc7f42ce9b4a8f760d12cae69a2a` | `2ff45bb056ede0f745e52f8d02c54b4ca724ca4c` | Sega Retro (Sonic 3) |
| Sonic 3 & Knuckles combinado (cartucho) | 4 MiB | `63522553` | `c5b1c655c19f462ade0ac4e17a844d10` | `cfbf98c36c776677290a872547ac47c53d2761d6` | [Sonic Retro, S3&K](https://web.archive.org/web/20250304232052/https://info.sonicretro.org/Sonic_the_Hedgehog_3_%26_Knuckles), "ROM dump status" [fonte antiga: cópia de 2025-03] |

Acesso de todas as fontes da tabela: 2026-10-12. A Sega Retro também lista um dump de EPROMs de
1993-10 e dois cartuchos piratas do Sonic 3, cada um com hash próprio (mesma página). Um cartucho
pirata comprado como original é recusado pela comparação de hash [dedução].

**Verificações feitas por cálculo** (script nosso no scratchpad, só sobre os números acima e
buffers sintéticos de zeros, sem nenhum dado de ROM):

1. **O dump combinado é S&K + Sonic 3 (EUA).** Combinando os CRC32 por partes (método
   `crc32_combine` do zlib, testado antes com dados sintéticos):
   - S&K + Sonic 3 EUA = `63522553`, igual ao CRC32 do dump combinado.
   - S&K + Sonic 3 Japão = `0c06aa82`.
   - S&K + Sonic 3 Europa = `92f0929e`.
   - O resultado confirma a concatenação da seção 1.1 [dedução verificada].
2. **As três versões do Sonic 3 diferem só no byte de região ($1F0).** O CRC32 é linear: para
   arquivos do mesmo tamanho, `crc(a) xor crc(b) = crc(a xor b) xor crc(zeros)`. Montei um buffer
   de 2 MiB de zeros com um único byte em $1F0, igual a 'U' xor 'J', 'E' xor 'J' e 'U' xor 'E'. Os
   três pares de CRC32 publicados batem exatamente com essa diferença.
   - As tabelas de cabeçalho da Sega Retro também só diferem em $1F0.
   - Consequência: os endereços de dados são os mesmos nas três versões, e a escolha de região não
     muda tabela de endereços [dedução verificada; a chance de coincidência do CRC32 é da ordem de
     1 em 4 bilhões por teste].
3. **O hash antigo do A.I.R. é o da combinação com o Sonic 3 japonês.** Um comentário no código do
   A.I.R. para macOS guarda uma checagem antiga: `size=0x400000, overwrite=0x2001f0:0x4a,
   checksum=0x0c06aa82`
   ([SetupViewController.m L63](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/build/_xcode/sonic3air_MacApp/SetupViewController.m#L63),
   acesso 2026-10-12). `0c06aa82` é exatamente o CRC32 de S&K + Sonic 3 Japão.
   - O A.I.R. troca o byte $2001F0 por $4A ('J') antes de conferir.
   - Logo, o arquivo da Steam é S&K + Sonic 3 com um byte de região que pode não ser 'J'
     [dedução forte].

### 3.3 O que o Sonic 3 A.I.R. confere hoje

- Tamanho `0x400000` e checksum `0x344983ffcfeff8cb`, depois de gravar $4A em $2001F0
  ([oxygenproject.json L9 e L18](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/oxygenproject.json#L9-L18);
  [ResourcesCache.cpp L245-L281](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/resources/ResourcesCache.cpp#L245-L281),
  acesso 2026-10-12).
- O checksum é o MurmurHash64A com semente 0 sobre o arquivo inteiro
  ([Tools.cpp L64-L126](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/librmx/source/rmxbase/tools/Tools.cpp#L64-L126),
  acesso 2026-10-12).
- O algoritmo original é de domínio público: "MurmurHash2 was written by Austin Appleby, and is
  placed in the public domain"
  ([smhasher, MurmurHash2.cpp L1-L3](https://github.com/aappleby/smhasher/blob/07bb4de10a63e8cc2e1724865454eba635742383/src/MurmurHash2.cpp#L1-L3),
  acesso 2026-10-12).
- O código do A.I.R. é GPL-3.0 e não deve ser copiado. Se o carregador quiser esse valor como
  segunda checagem, implementa o algoritmo a partir da descrição pública [dedução].

### 3.4 Identificação recomendada no carregador [dedução]

Tudo no navegador, sem enviar nada. O `SubtleCrypto.digest` faz SHA-1 e SHA-256, mas não MD5 nem
CRC32 (`web-platform.md:460-464`). Passos:

1. **Forma.** Aceitar um arquivo de exatamente 4.194.304 bytes, ou dois arquivos de exatamente
   2.097.152 bytes em qualquer ordem. Qualquer outro tamanho é recusado com mensagem clara (JOG-02),
   inclusive formatos com cabeçalho extra, que não foram estudados (pergunta 6).
2. **Montagem.** Com dois arquivos, identificar qual é qual pela série em $180 e montar a imagem
   canônica: S&K em $000000, Sonic 3 em $200000.
3. **Cabeçalhos.** Conferir sistema, série e checksum de cada metade (tabela 3.1).
4. **Hash por metade.** O SHA-1 da metade S&K tem de ser `88d6499d…`. Para a metade Sonic 3, gravar
   'J' em $1F0 numa cópia em memória e comparar com o SHA-1 japonês `7b98b21b…`. Isso aceita as três
   regiões e o arquivo da Steam com uma única referência (seção 3.2, item 2).
5. **Registro.** O SHA-1 do arquivo inteiro, como chegou, vai para o registro local que o B-00 pede.
   Se for `cfbf98c3…`, é a combinação com o Sonic 3 dos EUA.

## 4. Perguntas em aberto

1. **Byte de região do arquivo da Steam.** Qual é o byte em $2001F0 e qual é o SHA-1 do arquivo
   inteiro? Se for 'U', o arquivo é idêntico ao dump combinado da Sonic Retro. Resolve-se quando o
   Rodolfo calcular o hash na cópia dele.
2. **Atualização da Steam.** Desde a atualização que faz os jogos de Mega Drive abrirem pelo "SEGA
   MegaDrive/Genesis Interactive Hub" (nota na página do app 71162), a pasta `uncompressed ROMs`
   continua existindo no macOS? O caminho citado vem do código do A.I.R. de 2026-09-20.
3. **Leitores de cartucho.**
   - O Retrode 2 lê o par encaixado ou só um cartucho por vez?
   - O Retrode ainda é vendido e envia para o Brasil?
   - O Sanni precisa gravar firmware com programa no computador, o que pede aprovação pela regra 3.
   - Vale perguntar ao Rodolfo qual caminho ele prefere.
4. **Motor do jogador.** A física e a colisão do jogador no `sonic3k.asm` diferem das do `s3.asm`
   nas zonas do Sonic 3? Comparação rotina a rotina para o Analista de Disassembly, junto com as
   especificações de física.
5. **Escopo do M3.1 (Gerente de Projeto).** Segue o S3&K (Sonic e Tails sem o chefe final da Launch
   Base) ou pede o Sonic 3 sozinho? E em que ordem as seis zonas aparecem no jogo combinado? A
   ordem do teste de som põe Flying Battery (zona do S&K) entre Carnival Night e IceCap, mas ordem
   de teste de som não é ordem de jogo; falta confirmar.
6. **Arquivos com formato diferente.** Leitores e coletâneas podem gerar arquivos com cabeçalho
   extra ou bytes intercalados. O documento do A.I.R. manda só renomear `.md`, `.smd` e `.gen` para
   `.bin`. Vale suportar algum formato além do binário puro?
7. **Parecer jurídico.**
   - A exceção de salvaguarda do art. 6º, I, da Lei 9.609 cobre arte e música embutidas na ROM?
   - Usar o arquivo da Steam fora do programa da Sega é compatível com as seções 1.B, 2.A e 2.G do
     contrato da Steam?
   - Decisão para o Rodolfo, com advogado se ele quiser.
8. **Cartuchos da Tectoy.** Os cartuchos vendidos no Brasil nos anos 1990 têm a mesma ROM de uma
   das três versões? O hash do carregador responde isso quando houver uma cópia.

## 5. Referências

Todas acessadas em 2026-10-12.

- Leis: [Lei 9.609/1998](https://www.planalto.gov.br/ccivil_03/leis/l9609.htm);
  [Lei 9.610/1998](https://www.planalto.gov.br/ccivil_03/leis/l9610.htm).
- Steam:
  - [app 71162](https://store.steampowered.com/app/71162/Sonic_3__Knuckles/);
  - [app 34270](https://store.steampowered.com/app/34270/SEGA_Mega_Drive_and_Genesis_Classics/);
  - [app 1794960 (Sonic Origins)](https://store.steampowered.com/app/1794960/Sonic_Origins/);
  - [Steamworks, Removing a product](https://partner.steamgames.com/doc/store/retire_app);
  - [Steam Subscriber Agreement](https://store.steampowered.com/subscriber_agreement/).
- Sega: [comunicado do Sonic Origins, 2022-06-23](https://www.sega.co.jp/en/release/220623_1.html).
- Sonic 3 A.I.R.:
  - [site oficial e FAQ](https://sonic3air.org/);
  - [documento "legal alternatives"](https://docs.google.com/document/d/1oSud8dJHvdfrYbkGCfllAOp3JuTks7z4K5SwtVkXkx0/edit)
    [terceiros];
  - código no commit `de0fd6a`: `oxygenproject.json`, `ResourcesCache.cpp`,
    `PlatformFunctions.cpp`, `SetupViewController.m` e `Tools.cpp` (links nas seções 1 e 3).
- skdisasm `73de97c`: `README.md`, `s3.asm`, `sonic3k.asm`, `Lockon S3/LockOn Pointers.asm`,
  `Sound/Z80 Sound Driver.asm`, `build_tools/chkbitperfect.lua` (links nas seções 1 a 3).
- Leitores: [Retrode 2](https://www.retrode.com/en/?p=49);
  [Sanni Cart Reader](https://github.com/sanni/cartreader) e `MD.ino` no commit `b62b8db`.
- Wikis arquivadas:
  - [Sega Retro, Sonic 3, Technical information](https://web.archive.org/web/20241219082847/https://segaretro.org/Sonic_the_Hedgehog_3/Technical_information);
  - [Sega Retro, S&K, Technical information](https://web.archive.org/web/20250415220445/https://segaretro.org/Sonic_%26_Knuckles/Technical_information);
  - [Sonic Retro, Sonic 3 & Knuckles](https://web.archive.org/web/20250304232052/https://info.sonicretro.org/Sonic_the_Hedgehog_3_%26_Knuckles).
- Outras:
  - [plutiedev, lock-on](https://plutiedev.com/lockon);
  - [smhasher, MurmurHash2](https://github.com/aappleby/smhasher/blob/07bb4de10a63e8cc2e1724865454eba635742383/src/MurmurHash2.cpp#L1-L3);
  - imprensa [terceiros]: [Segabits](https://segabits.com/?p=77445),
    [Hardware.com.br](https://www.hardware.com.br/noticias/tectoy-anuncia-retorno-do-mega-drive-com-design-original-entrada-para-cartucho-22-jogos-na-memoria/).
