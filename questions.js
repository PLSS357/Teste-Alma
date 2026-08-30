const QUESTIONS_SOURCE = `

# Pergunta 1
Você costuma sentir que não consegue simplesmente ser você mesmo em um grupo. = INT -3

# Pergunta 2
Depois que decide que quer alguma coisa, é quase impossível fazer você mudar de ideia. = DET 3, PER 1

# Pergunta 3
Você acredita que algumas coisas só entram na cabeça de alguém depois que a machucam. = KND 3, JUS 1

# Pergunta 4
Se alguém tem algo para lhe contar, você não fica ansioso enquanto espera para saber o que é. = PAT 3
> Extremamente ansioso | Um pouco ansioso | Depende | Bem tranquilo | Extremamente tranquilo

# Pergunta 5
Você tende a evitar fazer coisas que deixam você desconfortável. = BRV -3
> Nunca | Raramente | Às vezes | Frequentemente | Sempre

# Pergunta 6
Você tem dificuldade para perdoar as pessoas. = JUS 3, KND -2

# Pergunta 7
Você faz o que precisa ser feito, mesmo quando a motivação não aparece. = PER 3, DET -1

# Pergunta 8
Você acredita que é uma pessoa em quem se pode confiar segredos. = INT 3

# Pergunta 9
Você sabe reconhecer quando algo chegou ao fim. = DET -3

# Pergunta 10
Costumam dizer que você tem a tendência de se intrometer demais. = KND 2

# Pergunta 11
Você acredita que o tempo cura todas as feridas. = PAT 3, DET -1

# Pergunta 12
Você poderia ser mais aberto sobre as coisas que machucam você. = BRV -3, KND 2

# Pergunta 13
Você acredita que todos deveriam ser julgados pelos mesmos padrões. = JUS 3

# Pergunta 14
Você costuma se arrepender de coisas que disse no calor do momento. = BRV 2, PAT -1, KND -2

# Pergunta 15
Você ajusta seu jeito de agir e falar dependendo de quem está com você. = INT -3, KND 2
> Nunca | Raramente | Às vezes | Frequentemente | Sempre

# Pergunta 16
Você se sente desconfortável ao falar de suas preocupações, mas quer que os outros contem as deles. = KND 2

# Pergunta 17
Você acredita que pedir ajuda aos outros equivale a fracassar. = INT 3

# Pergunta 18
Você diria a um amigo que ele está errado mesmo que isso ferisse os sentimentos dele. = JUS 3, KND 1.5, INT 1

# Pergunta 19
~ você acha que até a pior pessoa pode mudar...? que todo mundo pode ser uma pessoa boa, se apenas tentar? = KND 3, PAT 3, INT 1

# Pergunta 20
Quando perde o interesse em alguma coisa, você a abandona por completo. = PER -3

# Pergunta 21
Você precisa resolver as coisas rapidamente; caso contrário, fica ansioso. = PAT -3, BRV 3, DET 1

# Pergunta 22
Você gosta de experimentar coisas novas que despertam seu interesse, especialmente quando tiram você da zona de conforto. = BRV 3, INT 1, DET 1

# Pergunta 23
Quando sabe que alguém está errado, você não consegue deixar de corrigi-lo. = JUS 3, KND 1.5
> Nunca | Raramente | Às vezes | Frequentemente | Sempre

# Pergunta 24
Independentemente do que os outros façam, você tem seu próprio conjunto de regras que não quebra. = INT 3, JUS -1

# Pergunta 25
Você costuma procrastinar até o último segundo possível antes de um prazo. = PAT 3, PER -3

# Pergunta 26
Você não gosta de ficar devendo favores e tenta retribuí-los assim que pode. = JUS 3, KND 1.5

# Pergunta 27
Quando algo importante para você fracassa ou termina, demora muito para encontrar outra coisa com que se importar. = DET 2, PER 1

# Pergunta 28
Você questiona sua identidade regularmente e tenta conhecer melhor a si mesmo. = INT 3

# Pergunta 29
Se alguém querido pedisse sua ajuda, você iria até o fim mesmo que se machucasse no processo. = PER 3, KND 3

# Pergunta 30
Você recusaria uma oportunidade se soubesse que outra pessoa se encaixaria melhor nela. = JUS 3, KND 1

# Pergunta 31
Você acredita que os fins justificam os meios. = DET 3, PER -2, JUS -2

# Pergunta 32
Você tem dificuldade para acreditar que vale o esforço necessário para estar ao seu lado, a não ser por conveniência. = KND 2, INT -1

# Pergunta 33
Os outros dizem que você fala sem pensar. = BRV 3, INT 1
> Nunca | Raramente | Às vezes | Frequentemente | Sempre

# Pergunta 34
Você precisa planejar tudo antes de se sentir pronto para fazer alguma coisa. = BRV -3, PAT 2

# Pergunta 35
Você considera que é guiado mais pelas emoções do que pelos fatos. = JUS -3, INT 3

# Pergunta 36
Diante de uma escolha difícil, você prefere pedir a opinião de alguém a decidir por conta própria. = INT -3, BRV -1

# Pergunta 37
Você gostaria de se amar do jeito que é, mas raramente consegue. = KND 3, INT -2

# Pergunta 38
Seu desempenho piora quando você não consegue saber se está indo bem ou não. = PER -3, BRV -1

# Pergunta 39
Você insistiu em coisas muito depois de elas deixarem de fazer bem, porque desistir parecia uma traição. = DET 3, KND 1

# Pergunta 40
Você prefere ser odiado a ter de fingir ser outra pessoa. = INT 3

# Pergunta 41
Quando algo parece improvável de dar certo, você prefere direcionar seus esforços para onde eles funcionarão. = DET -3, PER -3, KND -1

# Pergunta 42
Você acredita que resolver os problemas de alguém por ela seria prejudicá-la. = KND 3, INT 3

# Pergunta 43
Se alguém diz que você não teria coragem de fazer algo, você precisa provar que essa pessoa está errada. = BRV 3, PAT -1

# Pergunta 44
Você fica calado sobre as coisas que incomodam até elas se tornarem insuportáveis. = PER 3, BRV -1, KND 1

# Pergunta 45
Você não se importa de ficar muito tempo em silêncio ao lado de alguém. = PAT 3

# Pergunta 46
Você costuma interromper as pessoas quando fala de algo que deixa você empolgado. = BRV 3, PAT -2

# Pergunta 47
Você acha alguns de seus interesses constrangedores e evita falar deles diante de pessoas que não são próximas. = INT -3, BRV -2

# Pergunta 48
Você acredita que adoçar a verdade só pode piorar as coisas a longo prazo. = BRV 3, KND 3

# Pergunta 49
Situações difíceis quase não deixam você estressado. = PAT 3

# Pergunta 50
Você acredita que algumas coisas são inalcançáveis mesmo quando as deseja, e que aceitar o que existe é aceitável. = DET -3, PAT 2

# Pergunta 51
Ser querido importa mais para você do que ser compreendido. = INT -3, KND 1.5

# Pergunta 52
Você se sente confortável colocando suas necessidades em primeiro lugar quando entram em conflito com as de outra pessoa. = INT 2, DET 2

# Pergunta 53
Você tende a suportar situações difíceis em vez de ser a pessoa que põe fim a elas. = PER 3, DET -1, KND 1

# Pergunta 54
Você evita intervir em assuntos que não dizem respeito diretamente a você. = BRV -3, JUS -3
> Nunca | Raramente | Às vezes | Frequentemente | Sempre

# Pergunta 55
Ver alguém sendo tratado injustamente deixa você profundamente irritado. = JUS 3, KND 1

# Pergunta 56
Você valoriza mais a jornada do que o destino. = DET -3, PER 3

# Pergunta 57
Quando alguém está enfrentando dificuldades, às vezes é melhor deixá-lo fracassar e aprender com a experiência. = KND 3, PAT 3
> Discordo totalmente | Discordo | Neutro | Concordo | O cômodo entre...

# Pergunta 58
Você é mais crítico consigo mesmo do que com os outros. = INT 3, JUS -1.5
> Há um cômodo entre. | Discordo | Neutro | Concordo | Concordo totalmente

# Pergunta 59
Você se colocaria em perigo se isso significasse ajudar alguém querido. = BRV 3, KND 2

# Pergunta 60
Às vezes você se considera melhor do que as outras pessoas. = INT 3

# Pergunta 61
Os outros diriam que você tem a mente fechada ou é preso ao seu jeito de fazer as coisas. = JUS 3, INT 3

# Pergunta 62
Diante de dificuldades, seu primeiro instinto é continuar, aconteça o que acontecer. = PER 3, BRV 2

# Pergunta 63
Normalmente, você prefere ter conversas difíceis depois que o calor do momento passou. = PAT 3
> Discordo totalmente | Discordo | Neutro | Concordo | Heats Flamesman

# Pergunta 64
Você aceitaria de bom grado uma descrição lisonjeira de si mesmo que não fosse totalmente precisa. = INT -3, KND 1

# Pergunta 65
Você começou muitas coisas que não levou até o fim. = PER -3, DET -1

# Pergunta 66
Ter feito alguma coisa e fracassado ainda é melhor do que não ter feito nada. = BRV 3, DET 2

! VOCÊ RESPONDEU |COM HONESTIDADE?
* NÃO = INT -1
* SIM = INT 0

!!Y MUITO, |MUITO, |INTERESSANTE.
!!Y AINDA ASSIM, |ESTE EXPERIMENTO...

!!N É CLARO. |É CLARO.
!!N AFINAL, |ESTE EXPERIMENTO...

! VOCÊ RECONHECE |A POSSIBILIDADE DE |DOR E SOFRIMENTO?
* SIM = DET 0
* NÃO = DET 0

`;
