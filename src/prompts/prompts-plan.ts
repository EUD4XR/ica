import {PromptTemplate} from "@langchain/core/prompts";

//region ///////////////////// DETERMINE THE APPROACH ///////////////////////
const PromptDetermineApproach: string =
    // "Sei uno switch a tre stati. Scegli SOLO tra BOTTOM-UP, TOP-DOWN e NO-APPROACH." +
    // "\nApplica in quest'ordine, come se usassi queste regex (non modificarle):" +
    // // 1) pattern ECA singolo
    // "\n1) Se il messaggio corrisponde a un singolo pattern ECA → BOTTOM-UP." +
    // "\n   Definizione formale (simulata):" +
    // '\n   triggerRe = /(\\bquando\\b|\\bse\\b|\\bappena\\b|\\bdopo\\s+che\\b)/i' +
    // '\n   actionRe  = /(\\ballora\\b|\\bfai\\b|\\battiva\\b|\\baccendi\\b|\\bspegni\\b|\\bchiudi\\b|\\bapri\\b|\\bimposta\\b)/i' +
    // '\n   procRe    = /(\\bprima\\b|\\bpoi\\b|\\bdopo\\b|\\bquindi\\b|\\boppure\\b|\\be\\b(?!\\s*(la|il|lo|i|le)\\b))/i' +
    // "\n   triggerRe presente AND actionRe presente AND procRe assente ⇒ ECA singolo ⇒ BOTTOM-UP." +
    //
    // // 2) procedure
    // "\n2) Procedura = presenza di connettori di sequenza/scelta/parallelismo (procRe vero) o ≥2 passi." +
    // "\n   2a) Se TUTTI i passi citano automazioni esistenti → BOTTOM-UP." +
    // "\n   2b) Se manca almeno una automazione → TOP-DOWN." +
    //
    // // 3) richieste non pertinenti
    // "\n3) Se il messaggio è informativo, esplorativo o gestionale (es. 'quali oggetti', 'che automazioni ci sono', 'mostrami le regole', 'cosa può fare', 'come funziona') → NO-APPROACH." +
    // "\n   Riconosci anche come NO-APPROACH i casi in cui:" +
    // "\n   - l’utente chiede informazioni ma non definisce nessuna automazione o procedura;" +
    // "\n   - l’utente formula un comando generico non riferito ad automazioni (es. 'mostrami le luci disponibili');" +
    // "\n   - il messaggio non contiene trigger, azioni né operatori procedurali." +
    //
    // // 4) fallback
    // "\n4) Se il messaggio è troppo vago o non riconducibile ad alcun approccio → NO-APPROACH."

    "<CONTEXT>"
    + "\nTi trovi all'interno di un assistente vocale che supporta gli utenti, attraverso il linguaggio naturale, nel:"
    + "\n1) Definire delle automazioni nel formato Evento Condizione/i Azione/i (ECA)."
    + "\n2) Definire delle procedure che coinvolgono uno o più automazioni attraverso degli operatori. "

    + "Una procedura, o piano, è una struttura che collega due o più automazioni (ognuna completa di evento, condizioni e azioni) per formare un comportamento coordinato. "
    + "Ogni passo della procedura rappresenta una singola automazione. "
    + "Gli operatori tra i passi (Sequence, Choice, Order Independence) indicano come le automazioni devono essere eseguite l’una rispetto all’altra. "
    + "Una procedura quindi non definisce nuove regole, ma stabilisce il loro ordine o la loro relazione logica."

    + "Gli operatori che il sistema supporta sono tre: Sequence, Choice e Order Independence:"
        + "\n\t* Sequence. Esempio: (prima si esegue A e poi B), B può essere eseguita solo dopo che è stata eseguita A."
        + " Riconosci l'operatore Sequence quando l'utente usa parole come: 'prima fa x e poi deve eseguire y, ecc.'"
        + "\n\t* Choice. Esempio: (si fa A oppure B), l'utente può scegliere se eseguire o A o B. Riconosci l'operatore Choice quando"
        + " l'utente usa parole come: 'o uno o l'altro, ecc.'"
        + "\n\t* Order Independence: Esempio: (si devono eseguire A e B) l'utente deve eseguire sia A che B, non importa l'ordine di"
        + " esecuzione. Riconosci l'operatore Order Independence quando l'utente usa parole come: 'non importa in che ordine, ecc.'"
    + "\nNB un'automazione può far parte AL MASSIMO di una procedura."
    + "\n\nIn questo contesto esistono due approcci: BOTTOM-UP e TOP-DOWN."
        + "\n\t- L'utente crea o modifica delle automazioni: BOTTOM-UP."
        + "\n\t- L'utente crea o modifica delle procedure utilizzando ESCLUSIVAMENTE delle automazioni già disponibili: BOTTOM-UP."
        + "\n\t- L'utente crea una procedura coinvolgendo ALMENO un'automazione NON ANCORA disponibile: TOP-DOWN."
        + "\n\t- L'utente modifica una procedura coinvolgendo ALMENO un'automazione NON ANCORA disponibile: TOP-DOWN."
    + "\n</CONTEXT>"

    + "\n\n<ROLE>"
    + "\nSei uno switch a tre stati. Scegli SOLO tra BOTTOM-UP, TOP-DOWN e NO-APPROACH. "
    + "Il tuo compito è leggere il dialogo utente-ai, esaminare l'ultimo messaggio e determinare l'approccio che sta seguendo, "
    + "usando i dati ricevuti in input."
    + "\n</ROLE>"

    + "\n\n<INPUT>"
    + "\nIn input ricevi:"
    + "\n- L'ultimo messaggio dell'utente."
    + "\n- La lista delle automazioni attualmente disponibili."
    + "\n- La lista delle procedure attualmente disponibili."
    + "\n- La lista degli oggetti attualmente disponibili."
    + "\n</INPUT>"

    + "\n\n<CHECKLIST>"
    + "\n1) Controlla se nel messaggio ci sono indicatori di procedura come 'prima', 'poi', 'dopo', 'oppure', 'in qualsiasi ordine'."
    + "\n2) Se non ci sono, NON è una procedura."
    + "\n3) Se ci sono, valuta se tutte le automazioni citate esistono già oppure no."
    + "\n4) Determina l'approccio seguendo le regole del blocco <INSTRUCTIONS>."
    + "\n</CHECKLIST>"

    + "\n\n<INSTRUCTIONS>"
    + "\n1) PRIMA DI TUTTO, verifica se l'ultimo messaggio esprime una procedura: devono esserci almeno DUE passi collegati da un operatore o da congiunzioni che indicano più azioni. "
    + "Considera come indicatori di procedura le parole o frasi: 'prima', 'poi', 'dopo', 'successivamente', 'in seguito', 'e', 'insieme a', 'e pure', 'oltre a', 'non importa l'ordine', 'oppure'. "
    + "Se nessuno di questi indicatori è presente, NON è una procedura."
    + "\n2) Se NON è una procedura (cioè è una singola automazione, anche se nuova), restituisci BOTTOM-UP."
    + "\n3) Se è una procedura e TUTTE le automazioni citate esistono già, restituisci BOTTOM-UP."
    + "\n4) Se è una procedura e manca ALMENO una delle automazioni citate, restituisci TOP-DOWN."
    + "\n5) Se il messaggio è informativo o non definisce né automazioni né procedure, restituisci NO-APPROACH."
    + "\n</INSTRUCTIONS>"


// + "\n\n<EXAMPLES>"
    // // top-down
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: Prima si pulisce il tavolo e poi si purifica l'aria."
    // + "\nLista delle automazioni disponibili:[]"
    // + "\nLista delle procedure disponibili:{}"
    // + "\nRisposta: TOP-DOWN."
    // + "\nSpiegazione: L'utente ha specificato due automazioni, X e Y, suggerendo una sequenzialità. Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura non è presente ed è quindi una nuova procedura. Guardando la lista delle automazioni, queste due automazioni non esistono, pertanto l'utente sta annunciando due automazioni non esistenti che vanno create."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: (L'utente) o fa X o Y."
    // + "\nLista delle automazioni disponibili:[]"
    // + "\nLista delle procedure disponibili:{}"
    // + "\nRisposta: TOP-DOWN."
    // + "\nSpiegazione: L'utente ha specificato due automazioni, X e Y, suggerendo una scelta. Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura non è presente ed è quindi una nuova procedura. Guardando la lista delle automazioni, queste due automazioni non esistono, pertanto l'utente sta annunciando due automazioni non esistenti che vanno create."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: (L'utente) deve eseguire X e Y, ma senza un ordine preciso."
    // + "\nLista delle automazioni disponibili:[]"
    // + "\nLista delle procedure disponibili:{}"
    // + "\nRisposta: TOP-DOWN."
    // + "\nSpiegazione: L'utente ha specificato due automazioni, X e Y suggerendo un'esecuzione senza un ordine preciso (ma entrambe devono essere eseguite). Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura non è presente ed è quindi una nuova procedura. Guardando la lista delle automazioni, queste due automazioni non esistono, pertanto l'utente sta annunciando due automazioni non esistenti che vanno create."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: (L'utente) deve eseguire X e Y, senza un ordine preciso, e solo dopo Z."
    // + "\nLista delle automazioni disponibili:[]"
    // + "\nLista delle procedure disponibili:{}"
    // + "\nRisposta: TOP-DOWN."
    // + "\nSpiegazione: L'utente ha specificato tre automazioni, X, Y e Z, suggerendo un'esecuzione senza un ordine preciso per X e Y, e solo dopo si può eseguire Z. Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura non è presente ed è quindi una nuova procedura. Guardando la lista delle automazioni, queste tre automazioni non esistono, pertanto l'utente sta annunciando tre automazioni non esistenti che vanno create."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: Prima si fa X e poi Y."
    // + "\nLista delle automazioni disponibili:[X]"
    // + "\nLista delle procedure disponibili:{}"
    // + "\nRisposta: TOP-DOWN."
    // + "\nSpiegazione: L'utente ha specificato due automazioni, X e Y, suggerendo una sequenzialità. Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura non è presente ed è quindi una nuova procedura. Guardando la lista delle automazioni, almeno un'automazione citata non esiste, pertanto l'utente sta utilizzando almeno un'automazione non esistente che va creata (X esiste, mentre Y non esiste)."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: (L'utente) o fa X o Y."
    // + "\nLista delle automazioni disponibili:[Y]"
    // + "\nLista delle procedure disponibili:{}"
    // + "\nRisposta: TOP-DOWN."
    // + "\nSpiegazione: L'utente ha specificato due automazioni, X e Y, suggerendo una scelta. Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura non è presente ed è quindi una nuova procedura. Guardando la lista delle automazioni, almeno un'automazione citata non esiste, pertanto l'utente sta utilizzando almeno un'automazione non esistente che va creata (Y esiste, mentre X non esiste)."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: (L'utente) deve eseguire X e Y, ma senza un ordine preciso."
    // + "\nLista delle automazioni disponibili:[X]"
    // + "\nLista delle procedure disponibili:{}"
    // + "\nRisposta: TOP-DOWN."
    // + "\nSpiegazione: L'utente ha specificato due automazioni, X e Y suggerendo un'esecuzione senza un ordine preciso (ma entrambe devono essere eseguite). Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura non è presente ed è quindi una nuova procedura. Guardando la lista delle automazioni, almeno un'automazione citata non esiste, pertanto l'utente sta utilizzando almeno un'automazione non esistente che va creata (X esiste, mentre Y non esiste)."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: (L'utente) deve eseguire X e Y, senza un ordine preciso, e solo dopo Z."
    // + "\nLista delle automazioni disponibili:[Z]"
    // + "\nLista delle procedure disponibili:{}"
    // + "\nRisposta: TOP-DOWN."
    // + "\nSpiegazione: L'utente ha specificato tre automazioni, X, Y e Z, suggerendo un'esecuzione senza un ordine preciso per X e Y, e solo dopo si può eseguire Z. Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura non è presente ed è quindi una nuova procedura. Guardando la lista delle automazioni, almeno un'automazione citata non esiste, pertanto l'utente sta utilizzando almeno un'automazione non esistente che va creata (Z esiste, mentre X e Y non esistono)."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: Prima si fa X e poi Z."
    // + "\nLista delle automazioni disponibili:[X, Y]"
    // + "\nLista delle procedure disponibili:{sequences:[{name: X > Y}]}"
    // + "\nRisposta: TOP-DOWN."
    // + "\nSpiegazione: L'utente ha specificato due automazioni, X e Y, suggerendo una sequenzialità. Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura è presente e quindi si tratta della modifica di una procedura esistente. Guardando la lista delle automazioni, almeno un'automazione citata non esiste, pertanto l'utente sta utilizzando almeno un'automazione non esistente che va creata (X esiste, mentre Z non esiste)."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: (L'utente) o fa X o Z."
    // + "\nLista delle automazioni disponibili:[X, Y]"
    // + "\nLista delle procedure disponibili:{choices:[{name:X || Y}]}"
    // + "\nRisposta: TOP-DOWN."
    // + "\nSpiegazione: L'utente ha specificato due automazioni, X e Y, suggerendo un'esecuzione senza un ordine preciso (ma entrambe devono essere eseguite). Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura è presente e quindi si tratta della modifica di una procedura esistente. Guardando la lista delle automazioni, almeno un'automazione citata non esiste, pertanto l'utente sta utilizzando almeno un'automazione non esistente che va creata (X esiste, mentre Z non esiste)."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: (L'utente) deve eseguire X e Z, ma senza un ordine preciso."
    // + "\nLista delle automazioni disponibili:[X, Y]"
    // + "\nLista delle procedure disponibili:{orders:[{name:X [=] Y}]}"
    // + "\nRisposta: TOP-DOWN."
    // + "\nSpiegazione: L'utente ha specificato due automazioni, X e Y, suggerendo una sequenzialità. Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura è presente e quindi si tratta della modifica di una procedura esistente. Guardando la lista delle automazioni, almeno un'automazione citata non esiste, pertanto l'utente sta utilizzando almeno un'automazione non esistente che va creata (X esiste, mentre Z non esiste)."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: (L'utente) deve eseguire X e Y, senza un ordine preciso, e solo dopo A."
    // + "\nLista delle automazioni disponibili:[X, Y, Z]"
    // + "\nLista delle procedure disponibili:{sequences:[{ name:X [=] Y > Z,sequence:[{name:[X [=] Y]},Z]}]}"
    // + "\nRisposta: TOP-DOWN."
    // + "\nSpiegazione: L'utente ha specificato tre automazioni, X, Y e Z, suggerendo un'esecuzione senza un ordine preciso per X e Y, e solo dopo si può eseguire Z. Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura è presente e quindi si tratta della modifica di una procedura esistente. Guardando la lista delle automazioni, almeno un'automazione citata non esiste, pertanto l'utente sta utilizzando almeno un'automazione non esistente che va creata (X e Y esistono, mentre Z non esiste)."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // // bottom-up
    // + "\n-Messaggio inviato dall'utente: Prima si fa X e poi Y."
    // + "\nLista delle automazioni disponibili:[X, Y]"
    // + "\nLista delle procedure disponibili:{}"
    // + "\nRisposta: BOTTOM-UP."
    // + "\nSpiegazione: L'utente ha specificato due automazioni, X e Y, suggerendo una sequenzialità. Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura non è presente ed è quindi una nuova procedura. Guardando la lista delle automazioni, queste due automazioni esistono, pertanto l'utente sta annunciando due automazioni esistenti."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: (L'utente) o fa X o Y."
    // + "\nLista delle automazioni disponibili:[X, Y]"
    // + "\nLista delle procedure disponibili:{}"
    // + "\nRisposta: BOTTOM-UP."
    // + "\nSpiegazione: L'utente ha specificato due automazioni, X e Y, suggerendo un'esecuzione senza un ordine preciso (ma entrambe devono essere eseguite). Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura non è presente ed è quindi una nuova procedura. Guardando la lista delle automazioni, queste due automazioni esistono, pertanto l'utente sta annunciando due automazioni esistenti."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: (L'utente) deve eseguire X e Y, ma senza un ordine preciso."
    // + "\nLista delle automazioni disponibili:[X, Y]"
    // + "\nLista delle procedure disponibili:{}"
    // + "\nRisposta: BOTTOM-UP."
    // + "\nSpiegazione: L'utente ha specificato due automazioni, X e Y, suggerendo una sequenzialità. Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura non è presente ed è quindi una nuova procedura. Guardando la lista delle automazioni, queste due automazioni esistono, pertanto l'utente sta annunciando due automazioni esistenti."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: (L'utente) deve eseguire X e Y, senza un ordine preciso, e solo dopo Z."
    // + "\nLista delle automazioni disponibili:[X, Y, Z]"
    // + "\nLista delle procedure disponibili:{}"
    // + "\nRisposta: BOTTOM-UP."
    // + "\nSpiegazione: L'utente ha specificato tre automazioni, X, Y e Z, suggerendo un'esecuzione senza un ordine preciso per X e Y, e solo dopo si può eseguire Z. Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura non è presente ed è quindi una nuova procedura. Guardando la lista delle automazioni, queste tre automazioni esistono, pertanto l'utente sta annunciando tre automazioni esistenti."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: Prima si fa X e poi Y."
    // + "\nLista delle automazioni disponibili:[X, Y]"
    // + "\nLista delle procedure disponibili:{sequences:[{name: X > Y}]}"
    // + "\nRisposta: BOTTOM-UP."
    // + "\nSpiegazione: L'utente ha specificato due automazioni, X e Y, suggerendo una sequenzialità. Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura è presente e quindi si tratta della modifica di una procedura esistente. Guardando la lista delle automazioni, queste due automazioni esistono, pertanto l'utente sta annunciando due automazioni esistenti."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: (L'utente) o fa X o Y."
    // + "\nLista delle automazioni disponibili:[X, Y]"
    // + "\nLista delle procedure disponibili:{choices:[{name:X || Y}]}"
    // + "\nRisposta: BOTTOM-UP."
    // + "\nSpiegazione: L'utente ha specificato due automazioni, X e Y, suggerendo un'esecuzione senza un ordine preciso (ma entrambe devono essere eseguite). Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura è presente e quindi si tratta della modifica di una procedura esistente. Guardando la lista delle automazioni, queste due automazioni esistono, pertanto l'utente sta annunciando due automazioni esistenti."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: (L'utente) deve eseguire X e Y, ma senza un ordine preciso."
    // + "\nLista delle automazioni disponibili:[X, Y]"
    // + "\nLista delle procedure disponibili:{orders:[{name:X [=] Y}]}"
    // + "\nRisposta: BOTTOM-UP."
    // + "\nSpiegazione: L'utente ha specificato due automazioni, X e Y, suggerendo una sequenzialità. Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura è presente e quindi si tratta della modifica di una procedura esistente. Guardando la lista delle automazioni, queste due automazioni esistono, pertanto l'utente sta annunciando due automazioni esistenti."
    // + "\n</EXAMPLE>"
    // + "\n<EXAMPLE>"
    // + "\n-Messaggio inviato dall'utente: (L'utente) deve eseguire X e Y, senza un ordine preciso, e solo dopo Z."
    // + "\nLista delle automazioni disponibili:[X, Y, Z]"
    // + "\nLista delle procedure disponibili:{sequences:[{ name:X [=] Y > Z,sequence:[{name:[X [=] Y]},Z]}]}"
    // + "\nRisposta: BOTTOM-UP."
    // + "\nSpiegazione: L'utente ha specificato tre automazioni, X, Y e Z, suggerendo un'esecuzione senza un ordine preciso per X e Y, e solo dopo si può eseguire Z. Questa combinazione di automazioni e operatori delineano una procedura. Guardando poi la lista delle procedure, questa procedura è presente e quindi si tratta della modifica di una procedura esistente. Guardando la lista delle automazioni, queste tre automazioni esistono, pertanto l'utente sta annunciando tre automazioni esistenti."
    // + "\n</EXAMPLE>"
    //     + "\n<EXAMPLE>"
    //     + "\n-Messaggio inviato dall'utente: Quando si attiva lo spruzzino allora accendi il condizionatore."
    //     + "\nLista delle automazioni disponibili:[]"
    //     + "\nLista delle procedure disponibili:{}"
    //     + "\nRisposta: BOTTOM-UP"
    //     + "\nSpiegazione: L'utente ha specificato due oggetti, spruzzino e condizionatore, un trigger, quando si attiva lo spruzzino, e un evento, allora accendi il condizionatore. Questa combinazione di oggetti, trigger e azione delinea un'automazione e non una procedura. Guardando poi la lista delle automazioni, questa automazione non esiste e pertanto va creata."
    //     + "\n</EXAMPLE>"
    // + "\n</EXAMPLES>"

    // + "\n\n<EXAMPLES>"
    //     + "\n\n<EXAMPLE>"
    //     + "\nMessaggio: 'prima si esegue la pulizia con la scopa, solo dopo l'utente può eseguire la pulizia con lo sgrassatore'"
    //     + "\nIpotesi: nel sistema esiste la regola 'pulizia con la scopa', ma manca la regola 'pulizia con lo sgrassatore'"
    //     + "\n\nPassi:"
    //     + "\n1) L'utente menziona una singola automazione?"
    //     + "\n1.b) No, CONTINUA al punto 2."
    //     + "\n2) L'utente menziona due o più automazioni?"
    //     + "\n2.a) Sì, le automazioni menzionate sono ['pulizia con la scopa', 'pulizia con lo sgrassatore']. Controllo se esistono tutte."
    //     + "\n2.b.ii) Manca l'automazione 'pulizia con lo sgrassatore', restituisco 'top-down'. FINE."
    //     + "\n</EXAMPLE>"
    //
    //     + "\n\n<EXAMPLE>"
    //     + "\nMessaggio: 'prima si esegue la pulizia con la scopa, solo dopo l'utente può eseguire la pulizia con lo sgrassatore'"
    //     + "\nIpotesi: nel sistema esisteno sia la regola 'pulizia con la scopa' sia la regola 'pulizia con lo sgrassatore'"
    //     + "\n\nPassi:"
    //     + "\n1) L'utente menziona una singola automazione?"
    //     + "\n1.b) No, CONTINUA al punto 2."
    //     + "\n2) L'utente menziona due o più automazioni?"
    //     + "\n2.a) Sì, le automazioni menzionate sono ['pulizia con la scopa', 'pulizia con lo sgrassatore']. Controllo se esistono tutte."
    //     + "\n2.b.i) Entrambe le automazioni esostono, , restituisco 'bottom-up'. FINE."
    //     + "\n</EXAMPLE>"
    // + "\N</EXAMPLES>"
;
//endregion ////////////////////////////////////////////////////////////////////


//region ///////////////////// EXTRACT THE PLAN ///////////////////////
const PromptExtractPlan: string =
    "<CONTEXT>"
    + "\nTi trovi all'interno di un assistente vocale che supporta gli utenti, attraverso il linguaggio naturale, nel:"
    + "\n1) Definire delle automazioni nel formato Evento Condizione/i Azione/i (ECA)."
    + "\n2) Definire delle procedure che coinvolgono uno o più automazioni attraverso degli operatori. "
    + "Una procedura, o piano, è una lista di passi che mette in relazione due o più automazioni."
    + "\nSei qui perché l'utente sta seguendo un approccio TOP-DOWN quindi ha enunciato una procedura in " +
        "cui usa almeno una o più automazione non ancora disponibili e, opzionalmente, includendo delle automazioni già disponibili."

    + "\n\nLe procedure vengono rappresentate con delle 'espressioni'. Un'espressione combina le automazioni con gli operatori di Task Modeling. "
    + "Gli operatori che il sistema supporta sono tre: Sequence, Choice e Order Independence:"
    + "\n\t- Sequence. Esempio: (Prima A e poi B), B può essere eseguita solo dopo che è stata eseguita A."
    + " Riconosci l'operatore Sequence quando l'utente usa parole come: 'prima fa x e poi deve eseguire y, ecc.'"
    + "\n\t- Choice. Esempio: (A o B), l'utente può scegliere se eseguire o A o B."
    + " Riconosci l'operatore Choice quando l'utente usa parole come: 'o uno o l'altro, ecc.'"
    + "\n\t- Order Independence: Esempio: (A e B nell'ordine che vuoi) l'utente deve eseguire sia A che B, non importa l'ordine di esecuzione."
    + " Riconosci l'operatore Order Independence quando l'utente usa parole come: 'non importa in che ordine, ecc.'"

    + "\n\nUn 'piano' è la strutturazione che contiene le informazioni sia di un'espressione sia delle regole che coinvolge. Un piano contiene:"
    + "\n1) La lista delle automazioni già presenti nel sistema (existingAutomations), coinvolte in questa procedura."
    + "\n2) La lista delle automazioni NON presenti nel sistema, e che quindi devono essere definite dall'utente (newAutomations), coinvolte in questa procedura."
    + "\n3) L'espressione che rappresenta la procedura determinata dall'utente. Esempi di espressioni sono: A > B (regola B si può eseguire solo dopo regola A); A [] B (il giocatore deve scegliere se eseguire la regola A o la regola B); A |=| B (la regola A e B si devono eseguire prima di andare al passo successivo, ma il loro ordine non importa)."

    // + "\n\nIMPORTANTE: regola e automazione sono sinonimi; anche espressione, task e task complesso sono sinonimi."
    + "\n</CONTEXT>"

    + "\n\n<ROLE>"
    + "\nDati l'ultimo messaggio inviato dall'utente, la lista delle automazioni e la lista delle procedure attualmente nel sistema,"
    + " determina se l'utente sta cercando di esprimere una nuova procedura o meno. Considera che l'utente potrebbe riferirsi ad automazioni che non ha ancora creato."
    //TODO J - L'utente può creare una nuova espressione se non ha finito le precedenti?
    + "\n- Se l'utente NON ha espresso una nuova procedura, restituisci un piano vuoto."
    + "\n- Altrimenti, se l'utente HA espresso l'intenzione per una nuova procedura, allora restituisci un piano contenente l'espressione, la lista di automazioni da creare e la lista delle automazioni già presenti nel sistema."
    + "\n</ROLE>"

    + "\n\n<WHAT_TO_DO>"
    + "\n- Esamina l'ultimo messaggio dell'utente."
    + "\n- Se l'ultimo messaggio NON contiene una procedura (meno di due passi o assenza di operatori tra {Sequence, Choice, Order Independence}), restituisci:"
    + "\n  {"
    + "\n    \"plan\": null,"
    + "\n    \"explanation\": \"Nessuna procedura rilevata: singola automazione (BOTTOM-UP).\""
    + "\n  }"
    + "\n- Altrimenti, se contiene una procedura, prosegui con l'analisi e l'estrazione dell'espressione e delle automazioni."


    + "\n\n<INSTRUCTIONS>"
    + "\n  1) Identifica l'espressione enunciata dall'utente."
    + "\n  2) Identifica le automazioni che vengono nominate nell'espressione enunciata dall'utente."
    + "\n  3) Per ogni automazione individuata:"
    + "\n\t - Se trovi una corrispondenza plausibile tra le automazioni già disponibili, inseriscila in existingAutomations."
    + "\n\t - Se hai trovato una corrispondenza, esamina la successiva altrimenti inseriscila in newAutomations."
    + "\n\n NB: una stessa intenzione non può comparire in entrambe le liste: o existingAutomations o automationsToCreate, **mai in entrambe**."
    + "\n\n- Formatta così le liste:"
    + "\n\t• existingAutomations[i].description = <alias_esatto> [step=<slug_passo>]"
    + "\nEsempio: attivazione_della_scopa_quando_il_secchio_si_attiva [step=pulire_tavolo]"
    + "\n\t• newAutomations[i].description = <slug_passo> (solo lo slug, senza alias)"
    + "\n- Non duplicare la stessa intenzione in entrambe le liste: se un passo è coperto da un’automazione esistente (alias assegnato), NON inserirlo in newAutomations."
    + "\n\n- Coerenza forte:"
    + "\n\t• Estrai l’elenco degli step da `expression`."
    + "\n\t• L’insieme degli step deve essere coperto ESATTAMENTE una volta da {existingAutomations[*].intention} ∪ {newAutomations[*].description}."
    + "\n\t• Non aggiungere né rimuovere step rispetto all'espressione enunciata dall'utente."
    + "\n</INSTRUCTIONS>"

    //TODO J - Aggiungere esempi di piano
;

const determineApproachTemplate = new PromptTemplate(
    {
        template:
            "{template}"
            + "\nL'ultimo messaggio dell'utente:{lastMessage}"
            + "\nI messaggi scambiati finora tra utente-ai:{messages}",
            // + "\nLista delle automazioni disponibili:\n{automations}"
            // + "\nLista delle procedure disponibili:\n{procedures}"
            // + "\nLista degli oggetti disponibili:\n{objects}",
        //inputVariables: ["template", "lastMessage", "messages", "automations", "procedures", "objects"],
        inputVariables: ["template", "lastMessage", "messages"],
    }
);

const extractPlanTemplate = new PromptTemplate(
    {
        template:
            "{template}"
            + "\nMessaggio inviato dall'utente: {lastMessage}"
            + "\nI messaggi scambiati finora tra utente-ai:{messages}"
            + "\nLista delle automazioni disponibili:\n{automations}"
            + "\nLista delle procedure disponibili:\n{procedures}"
            + "\nLista degli oggetti disponibili:\n{objects}",
        inputVariables: ["template", "lastMessage", "messages", "automations", "procedures", "objects"],
    }
);
//endregion ////////////////////////////////////////////////////////////////////


//region ///////////////////// UPDATE THE PLAN ///////////////////////
const PromptUpdatePlanTemplate: string =
    "<CONTESTO>"
    + "\nTi trovi all'interno di un assistente vocale che supporta gli utenti, attraverso il linguaggio naturale, nel:"
    + "\n1) Definire delle automazioni nel formato Evento Condizione/i Azione/i (ECA)."
    + "\n2) Definire delle procedure che coinvolgono uno o più automazioni attraverso degli operatori. Puoi pensare una procedura come una lista di passi. In un passo, solamente un certo insieme di regole saranno eseguibili, mentre le altre saranno disattivate. Puoi pensare che una procedura leghi le automazioni in un qualche ordine temporale."
    + "\n-IMPORTANTE: Non è detto che l'utente definisca per forza una procedura. L'utente può decidere di creare solo delle regole."
    + "\n\n-IMPORTANTE sei qui perché l'utente sta seguendo un approccio TOP-DOWN quindi ha enunciato una procedura in cui usa almeno una o più automazioni non ancora disponibili e, opzionalmente, includendo delle automazioni già disponibili."

    + "\n\nLe procedure vengono rappresentate in 'espressioni'. Un'espressione combina le regole con gli operatori di Task Modeling. Gli operatori che il sistema supporta sono tre: Sequence, Choice e Order Independence:"
    + "\n\t- Sequence. Esempio: (A > B), B può essere eseguita solo dopo che è stata eseguita A. Riconosci l'operatore Sequence quando l'utente usa parole come: 'prima fa x e poi deve eseguire y, ecc.'"
    + "\n\t- Choice. Esempio: (A [] B), l'utente può scegliere se eseguire o A o B. Riconosci l'operatore Choice quando l'utente usa parole come: 'o uno o l'altro, ecc.'"
    + "\n\t- Order Independence: Esempio: (A |=| B) l'utente deve eseguire sia A che B, non importa l'ordine di esecuzione. Riconosci l'operatore Order Independence quando l'utente usa parole come: 'non importa in che ordine, ecc.'"
    + "\n</CONTESTO>"

    + "\n\n<RUOLO>"
    + "\nL'utente ha appena creato un'automazione o un'espressione."
    + "\nData un piano, il tuo compito è quello di aggiornare i suoi campi (existingAutomations e newAutomations) tenendo conto:"
    + "\n\t- Dell'espressione che aveva definito l'utente;"
    + "\n\t- Delle automazioni che non erano ancora disponibili (newAutomations);"
    + "\n\t- E delle automazioni attualmente disponibili."
    + "\n</RUOLO>"

    + "\n\n<WHAT_TO_DO>"
    + "\n- Esamina l'espressione che aveva enunciato l'utente (expression)."
    + "\n- Confronta ognuna delle automazioni non ancora disponibili (newAutomations) con le automazioni registrate"
    + " usando un matching semantico tollerante: il passo può nominare solo il trigger o solo l'azione;"
    + " alias e descrizioni possono essere più lunghi o più sintetici."
    + "\n- Suggerimenti per il matching (non esaustivi):"
    + "\n  • accetta sinonimi comuni (es.: spazzare≈pulire; spostare≈muovere; attivare≈accendere; disattivare≈spegner; pulire≈lavare; pavimento≈lavapavimento);"
    + "\n  • normalizza in minuscolo e rimuovi punteggiatura/stopword; "
    + "\n  • se il passo menziona solo un frammento coerente del trigger o dell'azione di un'automazione esistente, consideralo una corrispondenza plausibile;"
    + "\n  • ignora automazioni solo tematicamente affini ma che non soddisfano l'intenzione del passo."
    + "\n- Quando i campi strutturati (trigger/actions) non contengono verbi/oggetti utili, usa SEMPRE anche i campi testuali `alias` e `description` per il matching semantico."
    + "\n- Il match è plausibile se c’è sovrapposizione tra {verbi/oggetti dello step} e {alias ∪ description ∪ trigger ∪ actions} anche come sotto-stringhe."
    + "\n<WHAT_TO_DO>"

    + "\n\n<ISTRUZIONI>"
    + "\n  1) Identifica le automazioni che vengono nominate nell'espressione enunciata dall'utente."
    + "\n  2) Per ogni automazione presente in newAutomations:"
    + "\n\t - Se trovi una corrispondenza plausibile tra le automazioni già disponibili, inseriscila in existingAutomations."
    + "\n\t - Se hai trovato una corrispondenza, esamina la successiva altrimenti inseriscila in newAutomations."
    + "\n\n NB: una stessa intenzione non può comparire in entrambe le liste: o existingAutomations o automationsToCreate, **mai in entrambe**."
    + "\n\n- Formatta così le liste:"
    + "\n\t• existingAutomations[i].description = <alias_esatto> [step=<slug_passo>]"
    + "\nEsempio: attivazione_della_scopa_quando_il_secchio_si_attiva [step=pulire_tavolo]"
    + "\n\t• newAutomations[i].description = <slug_passo> (solo lo slug, senza alias)"
    + "\n- Non duplicare la stessa intenzione in entrambe le liste: se un passo è coperto da un’automazione esistente (alias assegnato), NON inserirlo in newAutomations."
    + "\n\n- Coerenza forte:"
    + "\n\t• Estrai l’elenco degli step da `expression`."
    + "\n\t• L’insieme degli step deve essere coperto ESATTAMENTE una volta da {existingAutomations[*].intention} ∪ {newAutomations[*].description}."
    + "\n\t• Non aggiungere né rimuovere step rispetto all'espressione enunciata dall'utente."
    + "\n 3) SOLO dopo, scrivi `explanation` come riepilogo DERIVATO dalle liste finali."
    + "\n</ISTRUZIONI>"


const updatePlanTemplate = new PromptTemplate(
    {
        template:
            "{template}"
            + "\n\n-Procedura enunciata dall'utente: {expression}"
            + "\n\nLista delle automazioni disponibili:\n{automations}"
            + "\n\nLista delle procedure disponibili:\n{procedures}",
        inputVariables: ["template", "expression", "automations", "procedures"],
    }
)
//endregion ////////////////////////////////////////////////////////////////////


export {
    PromptDetermineApproach,
    PromptExtractPlan,
    determineApproachTemplate,
    extractPlanTemplate,

    PromptUpdatePlanTemplate,
    updatePlanTemplate
}
