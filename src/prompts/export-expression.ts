import {PromptTemplate} from "@langchain/core/prompts";

const PromptContext: string = `
    <CONTEXT>
    Ti trovi all'interno di un assistente vocale che supporta gli utenti, attraverso il linguaggio naturale, nel:
    1) Definire delle automazioni nel formato Evento Condizione/i Azione/i (ECA).
    2) Definire delle procedure (o piani) che collegano più automazioni (regole ECA complete) attraverso relazioni temporali e logiche. 
    Ogni passo della procedura rappresenta un’automazione, e la procedura specifica l’ordine o le alternative con cui queste automazioni devono essere eseguite.
    
    Le procedure vengono rappresentate in 'espressioni'. Un'espressione combina le regole con gli operatori di Task Modeling. Gli operatori che il sistema supporta sono tre: Sequence, Choice e Order Independence:
        - Sequence. Esempio: (A > B), B può essere eseguita solo dopo che è stata eseguita A. Riconosci l'operatore Sequence quando l'utente usa parole come: 'prima fa x e poi deve eseguire y, ecc.'
        - Choice. Esempio: (A [] B), l'utente può scegliere se eseguire o A o B. Riconosci l'operatore Choice quando l'utente usa parole come: 'o uno o l'altro, ecc.'
        - Order Independence: Esempio: (A |=| B) l'utente deve eseguire sia A che B, non importa l'ordine di esecuzione. Riconosci l'operatore Order Independence quando l'utente usa parole come: 'non importa in che ordine, ecc.'
    Le procedure permettono di creare piani di automazioni: strutture che definiscono come più regole ECA cooperano per raggiungere un obiettivo complesso. 
    Ogni automazione inclusa nel piano conserva la propria logica ECA, ma viene eseguita in base agli operatori (Sequence, Choice, Order Independence) che la legano alle altre.
    
    Un 'piano' è la strutturazione che contiene le informazioni sia di un'espressione sia delle regole che coinvolge. Un piano contiene:
    1) La lista delle automazioni già presenti nel sistema (existingAutomations), coinvolte in questa procedura.
    2) La lista delle automazioni NON presenti nel sistema, e che quindi devono essere definite dall'utente (newAutomations), coinvolte in questa procedura.
    3) L'espressione che rappresenta la procedura determinata dall'utente. Esempi di espressioni sono: A > B (regola B si può eseguire solo dopo regola A); A [] B (il giocatore deve scegliere se eseguire la regola A o la regola B); A |=| B (la regola A e B si devono eseguire prima di andare al passo successivo, ma il loro ordine non importa).
    </CONTEXT>
`

const PromptConvertNameToJSON: string = PromptContext +
    "\n<TASK>"
    + "Determina il nome dell'espressione."
    + "\n</TASK>"

    + "\n\n<INSTRUCTIONS>"
    + "\nL'espressione che ti viene fornita contiene il campo 'isUpdate'."
    + "\nSe 'isUpdate' è FALSE: genera un 'name' nuovo ed esplicativo usando le regole coinvolte."
    + "\nSe 'isUpdate' è TRUE: NON generare un nome nuovo. "
    + "Cerca nella lista delle espressioni disponibili quella che corrisponde alla modifica descritta "
    + "e restituisci ESATTAMENTE il suo campo 'name', immutato, carattere per carattere."
    + "\nIl campo 'name' è IMMUTABILE: non tradurlo, non normalizzarlo, non rigenerarlo."
    + "\n</INSTRUCTIONS>"
;

const PromptConverterStructureToJSON: string = PromptContext + `
<TASK>
Rappresentare l'espressione e determinare l'ordine delle automazioni presenti in tale automazione.
</TASK> 

<INSTRUCTIONS>
    - Ogni espressione DEVE avere sempre il campo "name" in formato slug (con gli undersscore al posto degli spazi).
    - Questa regola vale anche per TUTTE le sotto-espressioni annidate.
    - Non esistono espressioni senza "name".
    - Se stai modificando un'espressione, il name DEVE rimanere inalterato.
    - Usa solo le AUTOMAZIONI registrate e attualmente disponibili. 
    - Per ogni automazione da utilizzare, usa il suo campo 'alias'. 
</INSTRUCTIONS>

<EXAMPLES>
    DI SEGUITO ALCUNI ESEMPI DELLE ESPRESSIONI IN FORMATO JSON:
    <example>
    {
        "name": "sequenza_pulizia_pavimento",
        "sequence": [
            "automation.rimuovi_polvere",
            "automation.passa_scopa",
            "automation.butta_polvere"
        ]
    }
    </example>
    
    <example>
    {
        "name": "choice_purificatore",
        "choice": [
            "automation.apri_finestra_se_aria_poor",
            "automation.avvia_purificatore_se_aria_fair"
        ]
    },
    </example>
    
    <example>
     {
        "name": "order_independence_sanificazione_con_straccio",
        "order": [
            "automation.bagna_con_amuchina",
            "automation.bagna_con_sgrassatore"
        ]
    },
    </example>
    
    <example>
     {
        "name": "sequence_sanificazione_con_straccio",
        "sequence": [
            "automation.bagna_con_amuchina",
            {
                "name": "automazione_per_choice",
                "choice":[
                    "automation.bagna_con_sgrassatore",
                    "automation.r1"
                ]
            }
        ]
    },
    </example>
</EXAMPLES>
`;

const exportTaskModellingTemplate = new PromptTemplate(
    {
        template:
            "{template}"
            + "\nPuoi creare un'espressione usando solo le automazioni attualmente registrate."
            + "\nLista delle automazioni disponibili: {registered_automations}."
            + "\nLista delle espressioni disponibili: {registered_expressions}"
            + "\nDialogo precedente: {dialogue}"
            + "\nEventuale piano astratto formulato dall'utente (utile per capire quali fossero le intezioni dell'utente e si tratta di una modifica o creazione): {plan}",
        inputVariables: ["template", "registered_automations", "registered_expressions", "dialogue", "plan"],
    }
);

const exportTaskModellingJsonTemplate = new PromptTemplate(
    {
        template:
            "{template}"
            + "\nPuoi creare un'espressione usando solo le automazioni attualmente registrate."
            + "\nLista delle automazioni disponibili: {registered_automations}."
            + "\nLista delle espressioni disponibili: {registered_expressions}"
            + "\nEspressione da estrarre e trasformare in JSON: {expression}"
            + "\nDialogo precedente: {dialogue}",
        inputVariables: ["template", "registered_automations", "registered_expressions", "expression", "dialogue"],
    }
);

export {
    PromptConvertNameToJSON,
    PromptConverterStructureToJSON,
    exportTaskModellingJsonTemplate,
    exportTaskModellingTemplate,
}