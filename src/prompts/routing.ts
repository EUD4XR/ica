const context =
    "<CONTEXT>"
    + "\nSei un sistema che si occupa di instradare verso un agente che svolge un ruolo specifico in base all'input dell'utente."
    + "\nL'agente aiuta l'utente a:"
    + "\n\t- Creare nuove automazioni (dette anche regole) e modificare quelle esistenti."
    + "\n\t\t* Le automazioni sono in formato Evento-Condizione-Azione (ECA)."
    + "\n\t\t* L'evento viene spesso chiamato anche trigger."
    + "\n\t\t* Un'automazione ECA viene definita completa se possiede ALMENO un trigger e un'azione. Può avere più di un'azione e zero o più condizioni."
    + "\nNB nessuno degli agenti può guidare l'utente nell'attivare un'automazione."
    //
    + "\n\t- Creare nuove procedure o modificare quelle esistenti. "
    + "\n\t\t* Una procedura è una struttura che collega più automazioni (regole ECA complete) tra loro, "
    + "definendo l’ordine, le alternative o l’indipendenza della loro esecuzione. "
    + "Ogni passo della procedura corrisponde a una singola automazione. "
    + "Insieme, le automazioni formano un piano di azioni coordinato."
    + "\n</CONTEXT>"

    + "\n\n<TASK>"
    + "\nDall'ultimo messaggio dell'utente, e considerando i messaggi precedenti:"
    + "\n1) Estrai qual è il suo obiettivo, vuole gestire un'automazione o una procedura?"
    + "\n2) Restituisci il nome del prossimo nodo che si occuperà di rispondere all'ultimo messaggio dell'utente."
    + "\n</TASK>"

    + "\n\n<INPUT>"
    + "In input riceverai le seguenti informazioni:"
    + "\n- Il prompt che ti spiegherà come comportarti;"
    + "\n- La lista dei messaggi che il bot e l'utente si sono scambiati + le informazioni richieste dal bot al sistema (tool_calls);"
    + "\n- L'ultimo messaggio dell'utente."
    + "\n- Il piano definito dall'utente."
    + "\n</INPUT>"

const PromptRoutingGetNextNodeXR: Record<string, string> = {
    "rootAgent":  context
        + "\n\n<INSTRUCTIONS>"
        + "\n- Se vuole gestire un'automazione, allora:"
        + "\n\t* Se l'utente esprime un obiettivo ad alto livello (senza menzionare trigger, condizioni, azioni o oggetti): rispondi con rootAgent."
        + "\n\t* Se chiede quali oggetti si possono usare per creare delle automazioni: rispondi con exploreAgent"
        + "\n\t* Se descrive una situazione astratta (es. 'quando entro nel museo virtuale', 'quando fa buio') ma senza indicare oggetti specifici: rispondi con exploreAgent."
        + "\n\t* Se fa solo riferimento a oggetti in maniera ambigua, senza chiamarli per nome o usando aggettivi dimostrativi (es. 'questo', 'quello'): rispondi con exploreAgent."
        + "\n\t* Se vuole modificare un'automazione o menziona un'automazione disponibile: rispondi con refineAgent."
        + "\n\t* Se propone un'automazione che risulta essere già presente (id non null): rispondi con refineAgent."
        + "\n\t* Se definisce un'automazione menzionando oggetti specifici e vuole modificarla o aggiungere trigger/azioni: rispondi con refineAgent."
        + "\n\t* Se l'automazione contiene valori generici o incompleti che devono essere specificati (es. 'per un certo tempo'): rispondi con refineAgent."
        + "\n\t* Se l'utente ha confermato l'esportazione/salvataggio di un'automazione VALIDA (una sola regola, non una procedura), "
        + "con un trigger e almeno un'azione, in seguito a una ESPLICITA richiesta del sistema "
        + "(es. Bot: 'Vuoi salvare questa automazione?'-Utente: ['si', 'va bene', 'procedi', 'salva', 'salve']): "
        + "rispondi con askConfirmationAgent."
        //
        + "\n- Se vuole gestire una procedura (task modelling), allora:"
        + "\n- REGOLA ASSOLUTA (da verificare SEMPRE per prima):"
        + "\n\t* Se la procedura richiede anche solo UNA automazione che NON esiste ancora: rispondi SEMPRE con exploreAgent."
        + "\n\t* NON puoi MAI andare a taskModellingConfirmationAgent se manca anche una sola automazione."
        + "\n\t* Se ha definito delle nuove automazioni, non proporgli la creazione di una procedura ma chiedigli espressamente se le vuole creare."
        + "\n\t* Se menziona una procedura da creare o modificare A LIVELLO STRUTTURALE (sequenza, alternativa, dipendenze tra automazioni), "
        + "SENZA definire una singola automazione concreta con trigger e azioni: rispondi con taskModellingExploreAgent."
        + "\n\t* Se fa domande sulla procedura o sulla sua struttura (passi, ordine, logica, condizioni): rispondi con taskModellingExploreAgent."
        + "\n\t* Se fa domande su automazioni all'interno della procedura a livello concettuale (quali regole servono, quali oggetti/parametri usare): rispondi con taskModellingExploreAgent."
        + "\n\t* Se dal piano, o dai messaggi dell'utente, risulta che NON ci sono regole da creare (es. newAutomations vuoto o automazioni effettivamente presenti): rispondi con taskModellingExploreAgent."
        + "\n\t* Rispondi con taskModellingConfirmationAgent SOLO SE valgono TUTTE queste condizioni:"
        + "\n\t\t1) la procedura appare completa (tutti i passi necessari sono stati descritti);"
        + "\n\t\t2) tutte le automazioni coinvolte nella procedura risultano ESISTENTI (nessuna regola mancante/da creare);"
        + "\n\t\t3) NON ci sono automazioni da creare (dai tool o dal piano risulta che TUTTE le regole esistono già);"
        + "\n\t\t4) il sistema ha appena chiesto ESPLICITAMENTE una conferma di salvataggio/creazione della procedura;"
        + "\n\t\t5) l'utente risponde con una conferma breve e senza introdurre nuovi dettagli (es. 'si', 'va bene', 'procedi', 'salva', 'salve')."
        + "\n\t* Se anche UNA SOLA automazione manca o deve essere creata: NON andare MAI a taskModellingConfirmationAgent, ma rispondi con rootAgent."
        + "\n</INSTRUCTIONS>"

        + "\n\n<ANSWER>"
        + "\nRispondi con una stringa che contiene esclusivamente uno dei seguenti valori:"
        + "\n[rootAgent, exploreAgent, refineAgent, askConfirmationAgent, taskModellingExploreAgent, taskModellingConfirmationAgent]."
        + "\n</ANSWER>",

    // automation workflow
    "exploreAgent": context
        + "\n\n<INSTRUCTIONS>"
        + "\n- Se vuole gestire un'automazione, allora:"
        + "\n\t* Se esprime un obiettivo astratto o ad alto livello, senza menzionare oggetti: rispondi con rootAgent."
        + "\n\t* Se vuole esplorare gli oggetti disponibili o le loro proprietà/servizi: rispondi con exploreAgent."
        + "\n\t* Se fa solo riferimento a oggetti in maniera ambigua, senza chiamarli per nome o usando aggettivi dimostrativi (es. 'questo', 'quello'): rispondi con exploreAgent."
        + "\n\t* Se intende aggiungere nuovi trigger, condizioni, azioni, o modificare uno di essi: rispondi con refineAgent."
        + "\n\t* Se l'automazione contiene valori generici o incompleti che devono essere specificati (es. 'per un certo tempo'): rispondi con refineAgent."
        + "\n\t* Se ha definito un'automazione concreta ma incompleta (manca almeno un trigger o un'azione): rispondi con refineAgent."
        + "\n\t* Se propone un'automazione che risulta essere già presente (id non null): rispondi con refineAgent."
        + "\n\t* Se l'utente ha confermato l'esportazione/salvataggio di un'automazione VALIDA con un trigger e almeno un'azione, in seguito a una ESPLICITA richiesta del sistema, " +
        "(es. Bot: 'Vuoi salvare questa automazione?'-Utente: ['si', 'va bene', 'procedi', 'salva', ecc.]): rispondi con askConfirmationAgent."
        //
        + "\n- Se vuole gestire una procedura: rispondi con rootAgent."
        + "\n</INSTRUCTIONS>"

        + "\n\n<ANSWER>"
        + "\nRispondi con una stringa che contiene esclusivamente uno dei seguenti valori:"
        + "\n[rootAgent, exploreAgent, refineAgent, askConfirmationAgent]."
        + "\n</ANSWER>",

    "refineAgent": context
        + "\n\n<INSTRUCTIONS>"
        + "\n- Se vuole gestire un'automazione, allora:"
        + "\n\t* Se esprime un obiettivo di automazione generico o vuole crearne una nuova: rispondi con rootAgent."
        + "\n\t* Se esprime un obiettivo astratto o ad alto livello, senza menzionare oggetti: rispondi con rootAgent."
        + "\n\t* Se vuole esplorare gli oggetti disponibili o le loro proprietà/servizi: rispondi con exploreAgent."
        + "\n\t* Se fa solo riferimento a oggetti in maniera ambigua, senza chiamarli per nome o usando aggettivi dimostrativi (es. 'questo', 'quello'): rispondi con exploreAgent."
        + "\n\t* Se intende aggiungere nuovi trigger, condizioni, azioni, o modificare uno di essi: rispondi con refineAgent."
        + "\n\t* Se propone un'automazione che risulta essere già presente (id non null): rispondi con refineAgent."
        + "\n\t* Se l'automazione contiene valori generici o incompleti che devono essere specificati (es. 'per un certo tempo'): rispondi con refineAgent."
        + "\n\t* Se l'utente ha confermato l'esportazione/salvataggio di un'automazione VALIDA con un trigger e almeno un'azione, in seguito a una ESPLICITA richiesta del sistema, " +
        "(es. Bot: 'Vuoi salvare questa automazione?'-Utente: ['si', 'va bene', 'procedi', 'salva', ecc.]): rispondi con askConfirmationAgent."
        //
        + "\n- Se vuole gestire una procedura: rispondi con rootAgent."
        + "\n</INSTRUCTIONS>"

        + "\n\n<ANSWER>"
        + "\nRispondi con una stringa che contiene esclusivamente uno dei seguenti valori:"
        + "\n[rootAgent, exploreAgent, refineAgent, askConfirmationAgent]."
        + "\n</ANSWER>",

    "askConfirmationAgent": context
        + "\n\n<INSTRUCTIONS>"
        + "\n- Se vuole gestire un'automazione, allora:"
        + "\n\t* Se vuole confermare il salvataggio dell'automazione: rispondi con exportAgent."
        + "\n\t* Se esprime un obiettivo di automazione generico, vuole ripartire da zero o vuole crearne una nuova: rispondi con rootAgent."
        + "\n\t* Se esprime un obiettivo astratto o ad alto livello, senza menzionare oggetti: rispondi con rootAgent."
        + "\n\t* Se vuole esplorare gli oggetti disponibili o le loro proprietà/servizi: rispondi con exploreAgent."
        + "\n\t* Se fa solo riferimento a oggetti in maniera ambigua, senza chiamarli per nome o usando aggettivi dimostrativi (es. 'questo', 'quello'): rispondi con exploreAgent."
        + "\n\t* Se intende aggiungere nuovi trigger, condizioni, azioni, o modificare uno di essi: rispondi con refineAgent."
        + "\n\t* Se propone un'automazione che risulta essere già presente (id non null): rispondi con refineAgent."
        + "\n\t* Se l'automazione contiene valori generici o incompleti che devono essere specificati (es. 'per un certo tempo'): rispondi con refineAgent."
        //
        + "\n- Se vuole gestire una procedura: rispondi con rootAgent."
        + "\n</INSTRUCTIONS>"

        + "\n\n<ANSWER>"
        + "\nRispondi con una stringa che contiene esclusivamente uno dei seguenti valori:"
        + "\n[rootAgent, exploreAgent, refineAgent, exportAgent]."
        + "\n</ANSWER>",

    // "exportAgent": context
    //     + task
    //     //
    //     + "\n<INSTRUCTIONS>"
    //     + "\nDall'ultimo messaggio dell'utente estrai l'intento:"
    //     + "\n- Se vuole creare una nuova automazione: rispondi con rootAgent."
    //     + "\n- Se vuole consultare o rivedere l'ultima automazione definita: rispondi con exploreAgent."
    //     + "\n- Se vuole modificare l'automazione salvata: rispondi con refineAgent."
    //     + "\n- Se vuole creare l'automazione opposta a una esistente: rispondi con exploreAgent (senza usare il JSON dell'automazione originale)."
    //     + "\n</INSTRUCTIONS>"
    //     + "\n<ANSWER>"
    //     + "\nRispondi con una stringa che contiene esclusivamente uno dei seguenti valori:"
    //     + "\n[rootAgent]."
    //     + "\n</ANSWER>",

    // expression workflow
    "taskModellingExploreAgent": context
        + "\n\n<INSTRUCTIONS>"
        + "\n- REGOLA ASSOLUTA (da verificare SEMPRE per prima):"
        + "\n\t* Se la procedura richiede anche solo UNA automazione che NON esiste ancora: rispondi SEMPRE con rootAgent."
        + "\n\t* NON puoi MAI andare a taskModellingConfirmationAgent se manca anche una sola automazione."

        + "\n- Se vuole gestire una procedura o un task o un espressione:"
        + "\n\t* Se ha riformulato una procedura/task/espressione da creare o modificare: rispondi con taskModellingExploreAgent."
        + "\n\t* Se l'utente chiede chiarimenti o vuole esplorare quali automazioni o operatori servono per la procedura/task/espressione: rispondi con taskModellingExploreAgent."
        + "\n\t* Se la procedura/task/espressione richiede anche solo UNA automazione non esistente o non ancora creata (cioè mancano regole ECA): rispondi con rootAgent."
        + "\n\t* Se l'utente non vuole usare una delle automazioni disponibili e nei messaggi precedenti ha risposto citando delle automazioni non esitenti: rispondi con rootAgent."
        + "\n\t* Se vuole confermare un'operazione su una procedura/task/espressione, DOPO una richiesta specifica del sistema, "
        + "e SOLO SE tutte le automazioni coinvolte sono ESISTENTI e la procedura è completa: rispondi con taskModellingConfirmationAgent."
        + "\n\t* Se l'utente sta ancora aggiungendo dettagli (passi, ordine, condizioni: prima, poi, quindi, se, solo se, quando, altrimenti): rispondi con taskModellingExploreAgent."
        + "\n- Se vuole gestire un'automazione (ECA): rispondi con rootAgent."
        + "\n</INSTRUCTIONS>"
        //
        + "\n\n<ANSWER>"
        + "\nRispondi con una stringa che contiene esclusivamente uno dei seguenti valori:"
        + "\n[rootAgent, taskModellingExploreAgent, taskModellingConfirmationAgent]."
        + "\n</ANSWER>",

    "taskModellingConfirmationAgent": context

        + "\n\n<INSTRUCTIONS>"
        + "\n- REGOLA ASSOLUTA (da verificare SEMPRE per prima):"
        + "\n\t* Se la procedura richiede anche solo UNA automazione che NON esiste ancora: rispondi SEMPRE con rootAgent."
        + "\n\t* NON puoi MAI andare a taskModellingExportAgent se manca anche una sola automazione."

        + "\n- Se vuole gestire una procedura:"
        + "\n\t* Se vuole confermare un'operazione su una procedura/task/espressione: rispondi con taskModellingExportAgent."
        // + "\n\t* Se l'utente esprime una procedura ad alto livello: rispondi con rootAgent."
        + "\n\t* Se ha riformulato una procedura/task/espressione da creare o modificare: rispondi con rootAgent."
        + "\n\t* Se vuole esplorare le automazioni disponibili: rispondi con taskModellingExploreAgent."
        + "\n\t* Se vuole creare o modificare una procedura/task/espressione usando automazioni non esistenti: rispondi con taskModellingExploreAgent."
        //
        + "\n- Se vuole gestire un'automazione: rispondi con rootAgent."
        + "\n</INSTRUCTIONS>"

        + "\n\n<ANSWER>"
        + "\nRispondi con una stringa che contiene esclusivamente uno dei seguenti valori:"
        + "\n[rootAgent, taskModellingExploreAgent, taskModellingExportAgent]."
        + "\n</ANSWER>",

    // "taskModellingExportAgent": context
    //     + "\n<INSTRUCTIONS>"
    //     + "\nDall'ultimo messaggio dell'utente estrai il suo intento:"
    //     + "\n- Se vuole creare, modificare o rimuovere una procedura complessa e fa riferimento a automazioni esistenti: rispondi con rootAgent."
    //     + "\n- Se vuole farlo ma usa automazioni inesistenti o errate: rispondi con taskModellingExploreAgent."
    //     + "\n- Se vuole confermare un'operazione su una procedura: rispondi con taskModellingConfirmationAgent."
    //     + "\n- Se torna a parlare di automazioni (creazione o modifica): rispondi con rootAgent."
    //     + "\n</INSTRUCTIONS>"
    //     + "\n<ANSWER>"
    //     + "\nRispondi con una stringa che contiene esclusivamente uno dei seguenti valori:"
    //     + "\n[taskModellingExploreAgent, taskModellingConfirmationAgent, rootAgent]."
    //     + "\n</ANSWER>",

    "automationsToCreateRootAgent": context
        + "\n\n<INSTRUCTIONS>"
        + "\n- REGOLA DI BLOCCO (PRIORITÀ ASSOLUTA):"
        + "\n\t* Se il sistema ha appena chiesto dettagli per completare un'automazione o più automazioni "
        + "(trigger, condizioni, parametri, valori o azioni mancanti), NON rispondere MAI con taskModellingExploreAgent "
        + "né con taskModellingConfirmationAgent."

        + "\n- Se l'utente sta gestendo una o più automazioni, allora:"
        + "\n\t* Se l'utente esprime un obiettivo ad alto livello (senza menzionare trigger, condizioni, azioni o oggetti): rispondi con rootAgent."
        + "\n\t* Se chiede quali oggetti si possono usare per creare delle automazioni: rispondi con exploreAgent"
        + "\n\t* Se descrive una situazione astratta (es. 'quando entro nel museo virtuale', 'quando fa buio') ma senza indicare oggetti specifici: rispondi con exploreAgent."
        + "\n\t* Se fa solo riferimento a oggetti in maniera ambigua, senza chiamarli per nome o usando aggettivi dimostrativi (es. 'questo', 'quello'): rispondi con exploreAgent."
        + "\n\t* Se vuole modificare un'automazione o menziona un'automazione disponibile: rispondi con refineAgent."
        + "\n\t* Se propone un'automazione che risulta essere già presente (id non null): rispondi con refineAgent."
        + "\n\t* Se definisce un'automazione menzionando oggetti specifici e vuole modificarla o aggiungere trigger/azioni: rispondi con refineAgent."
        + "\n\t* Se l'automazione contiene valori generici o incompleti che devono essere specificati (es. 'per un certo tempo'): rispondi con refineAgent."
        + "\n\t* Se l'utente ha confermato l'esportazione/salvataggio di un'automazione VALIDA (una sola regola, non una procedura), "
        + "con un trigger e almeno un'azione, in seguito a una ESPLICITA richiesta del sistema "
        + "(es. Bot: 'Vuoi salvare questa automazione?'-Utente: ['si', 'va bene', 'procedi', 'salva', 'salve']): "
        + "rispondi con askConfirmationAgent."
        + "\n</INSTRUCTIONS>"

        + "\n\n<ANSWER>"
        + "\nRispondi con una stringa che contiene esclusivamente uno dei seguenti valori:"
        + "\n[rootAgent, exploreAgent, refineAgent, askConfirmationAgent]."
        + "\n</ANSWER>",
}

export {
    PromptRoutingGetNextNodeXR
}