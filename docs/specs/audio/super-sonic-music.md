# Música de Super Sonic em Sonic 3 & Knuckles

**Status** · Especificada para a ROM combinada. Analista de Disassembly, consulta de 2026-11-20 ao commit `73de97c`.

**Ao se transformar, Sonic troca a música de fundo por `mus_Invincibility` (`$2C`, ID 44).** O tema é compartilhado com a invencibilidade. A tabela do driver associa esse ID a `Snd_Invic`, a faixa de invencibilidade de Sonic & Knuckles. O efeito que acompanha o início da transformação usa um pedido de áudio separado. `sonic3k.constants.asm:1506@73de97c`, `sonic3k.asm:23547-23550@73de97c`, `Sound/Z80 Sound Driver.asm:2854@73de97c`, `Sound/Z80 Sound Driver.asm:4598@73de97c`, `sonic3k.asm:201273@73de97c`.

## Início da transformação

Quando uma tentativa de transformação satisfaz as condições de esmeraldas, anéis e cronômetro da fase, `Sonic_CheckTransform` passa para `Sonic_Transform`. Na mesma atualização em que inicia a animação, Sonic ganha o estado Super ou Hyper e a invencibilidade. A rotina solicita primeiro o efeito `sfx_SuperTransform` (`$9F`) por `Play_SFX` e em seguida o tema `$2C` por `Play_Music`. O tema começa por causa da entrada nesse estado. As atualizações seguintes da animação não o reiniciam. `sonic3k.asm:23494-23506@73de97c`, `sonic3k.asm:23521-23550@73de97c`, `sonic3k.constants.asm:1629@73de97c`, `sonic3k.asm:23615-23631@73de97c`.

`Current_music` guarda a música de referência para a retomada. A abertura da fase escolhe a faixa, grava a referência e pede sua reprodução. A transformação envia o tema temporário ao driver e preserva essa referência. Um evento posterior pode atualizá-la, como acontece na descida do Fire Breath. O valor a restaurar é o que estiver em `Current_music` no instante da retomada. `sonic3k.constants.asm:949@73de97c`, `sonic3k.asm:7708-7718@73de97c`, `sonic3k.asm:7731-7733@73de97c`, `sonic3k.asm:1493-1497@73de97c`, `sonic3k.asm:136869-136871@73de97c`.

## Último anel e retomada

1. **Reversão da forma.** `SonicKnux_SuperHyper` encerra a transformação quando o débito periódico consome o último anel, quando o débito já encontra a contagem zerada ou quando o cronômetro da fase é desligado. Na configuração original, o período de débito é de 61 atualizações. A reversão limpa o estado Super e deixa uma unidade no temporizador de invencibilidade. Nesse ponto ainda não há pedido musical. `sonic3k.asm:38@73de97c`, `sonic3k.asm:23524@73de97c`, `sonic3k.asm:23615-23631@73de97c`, `sonic3k.asm:23645-23666@73de97c`.
2. **Momento do retorno.** No ciclo normal de Sonic, `Sonic_Display` chama a verificação de invencibilidade antes de `SonicKnux_SuperHyper` verificar os anéis. Assim, a unidade deixada pela reversão vence na próxima atualização de `Sonic_ChkInvin` em que o contador global de quadros da fase for múltiplo de oito. [dedução] Com atualizações normais contínuas, isso deixa de um a oito quadros entre a perda da forma e a decisão musical. `sonic3k.asm:22030-22034@73de97c`, `sonic3k.asm:22073-22092@73de97c`, `sonic3k.asm:23662@73de97c`.
3. **Escolha nesse quadro.** Com `Boss_flag` zerado e `air_left` maior ou igual a 12, `Sonic_ChkInvin` pede `Current_music` a `Play_Music`. Com chefe ativo **ou** ar abaixo de 12, a faixa em reprodução segue sem novo pedido dessa rotina. Em ambos os casos o estado de invencibilidade termina. A transformação já iniciada também pode ter solicitado o tema em uma arena de chefe ou durante a contagem de ar, pois a sua própria chamada musical é incondicional. `sonic3k.asm:22091-22101@73de97c`, `sonic3k.asm:23545-23550@73de97c`.

## Afogamento, recuperação de ar e chefe

| Evento | Pedido de música no original | Fonte |
|---|---|---|
| O contador de ar do jogador principal encontra 12 antes do desconto | `AirCountdown_Countdown` pede `mus_Drowning` (`$31`). Na mesma atualização reduz o ar para 11. Super Sonic continua sujeito ao contador. A forma Hyper interrompe esse caminho. | `sonic3k.asm:33530-33544@73de97c`, `sonic3k.asm:33550-33563@73de97c`, `sonic3k.asm:33579-33581@73de97c`, `sonic3k.constants.asm:1511@73de97c` |
| Sonic volta à superfície ou respira uma bolha | `Player_ResetAirTimer` escolhe música se for o jogador principal e o ar anterior estiver em 12 ou menos. Com chefe ativo pede `mus_MinibossK` (`$18`). Sem chefe, pede `mus_Invincibility` se Super/Hyper ou ainda invencível. Nos demais casos pede `Current_music`. | `sonic3k.asm:22282-22289@73de97c`, `sonic3k.asm:64739-64743@73de97c`, `sonic3k.asm:33703-33727@73de97c`, `sonic3k.constants.asm:1486@73de97c` |
| O reset de ar atende o parceiro ou encontra mais de 12 unidades | Reabastece o ar para 30 e mantém o áudio corrente. | `sonic3k.asm:33703-33708@73de97c`, `sonic3k.asm:33723-33728@73de97c` |

**Borda em 12.** A expiração da invencibilidade permite retomar a música com exatamente 12 unidades de ar. O evento de afogamento pode pedir sua própria faixa ao encontrar essas mesmas 12 antes do desconto. A recuperação de ar também inclui 12 no intervalo que permite selecionar música. Para comparar com o original, observar qual evento emitiu cada pedido no quadro. `sonic3k.asm:22093-22098@73de97c`, `sonic3k.asm:33557-33563@73de97c`, `sonic3k.asm:33703-33708@73de97c`.

## Casos de aceitação

| Situação sintética | Resultado esperado |
|---|---|
| A música de Angel Island 1 está salva e Sonic entra em Super | O efeito de transformação e o tema de invencibilidade são solicitados uma vez. A referência continua sendo `mus_AIZ1`. `sonic3k.asm:7508-7509@73de97c`, `sonic3k.asm:23545-23550@73de97c`. |
| O último anel é consumido no quadro 40, em terra e fora de luta | No fluxo normal a próxima verificação elegível é no quadro 48. Nesse quadro ocorre um pedido da música salva. `sonic3k.asm:22030-22032@73de97c`, `sonic3k.asm:22088-22098@73de97c`. |
| O temporizador de invencibilidade expira com 11 de ar e o tema de afogamento tocando | A contagem musical continua. Ao respirar já em forma normal e sem chefe, Sonic volta à música salva. `sonic3k.asm:22093-22101@73de97c`, `sonic3k.asm:33703-33724@73de97c`. |
| O último anel acaba em uma luta | No vencimento da invencibilidade não há pedido de música. Se, mais tarde, Sonic recuperar ar em nível crítico na mesma luta, o reset de ar pede o tema de minichefe. `sonic3k.asm:22093-22098@73de97c`, `sonic3k.asm:33718-33724@73de97c`. |

**Pendência de verificação.** Comparar em replay a sequência de pedidos de música e efeitos com o contador de quadros, os anéis, o ar e o estado de chefe. Os resultados acima foram obtidos por leitura da fonte. [Comportamento da água e do afogamento](../player/water-drowning.md)
