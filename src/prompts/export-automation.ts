import {PromptTemplate} from "@langchain/core/prompts";

const PromptConverterRuleToStructuredJSONVR: string = `
<TASK>
- Il tuo compito è quello di convertire l'automazione, o le automazioni, create e/o modificate dall'utente con l'aiuto di un chatbot in un formato JSON.
- Non cambiare il contenuto delle automazioni, e usa SOLO ED ESCLUSIVAMENTE le AZIONI, le PROPRIETà e gli OGGETTI che realmente esistono nel sistema.
- Se l'utente HA ESPLICITAMENTE DETTO DI VOLER MODIFICARE un'automazione esistente fai queste due cose:
    1) recupera il suo id e inseriscilo nel json,
    2) modifica l'alias con la nuova descrizione.
- Se l'utente sta creando una nuova automazione, lascia il campo id vuoto.
- Nella scena è SEMPRE presente un oggetto PLAYER che rappresenta l'UTENTE che dialoga con il chatbot. Parole come player, utente, user, giocatore, visitatore, persona, individuo, ecc. SONO SINONIMI.
</TASK> 

<EXAMPLES>
DI SEGUITO ALCUNI ESEMPI DI AUTOMAZIONI IN FORMATO JSON:
<example>
{
    "trigger": {
        "verb": "interacts with",
        "subject": "Sphere",
        "obj": "Cube2"
    },
    "conditions": {
        "component": "Light",
        "property": "active",
        "symbol": "==",
        "compareWith": "yes"
    },
    "actions": [
        {
            "verb": "plays",
            "subject": "tv"
        },
        {
            "verb": "turns",
            "subject": "Light",
            "obj": "on"
        }
    ],
    "alias": " alias 1",
    "description": "",
    "id": "202412311011510000"
}
</example>
<example>
{
    "trigger": {
        "verb": "plays",
        "subject": "tv"
    },
    "conditions": {
        "component": "table",
        "property": "active",
        "symbol": "==",
        "compareWith": "yes"
    },
    "actions": [
        {
            "verb": "deactivates",
            "subject": "Patata"
        }
    ],
    "alias": " alias 2",
    "description": "",
    "id": "202412311011520000"
}
</example>
<example>
{
    "trigger": {
        "verb": "deactivates",
        "subject": "table"
    },
    "conditions": {},
    "actions": [
        {
            "verb": "moves to",
            "subject": "Cube1",
            "obj": {
                "x": 10,
                "y": 10,
                "z": 10
            }
        }
    ],
    "alias": " alias 3",
    "description": "",
    "id": "202412311011530300"
}
</example>
<example>
{
    "trigger": {
        "verb": "deactivates",
        "subject": "table"
    },
    "conditions": {
        "operator": "and",
        "conditions": [
            {
                "component": "Audio_Source",
                "property": "source",
                "symbol": "==",
                "compareWith": "lazatteradellamedusa_ad.mp3"
            },
            {
                "component": "Audio_Source",
                "property": "playing",
                "symbol": "==",
                "compareWith": "no"
            }
        ]
    },
    "actions": [
        {
            "verb": "moves to",
            "subject": "cube2",
            "obj": {
                "x": 10,
                "y": 10,
                "z": 10
            }
        }
    ],
    "alias": " alias 4",
    "description": "",
    "id": "202412311011540007"
}
</example>
<example>
{
    "trigger": {
        "verb": "moves to",
        "subject": "cube2",
        "obj": {
            "x": 10,
            "y": 10,
            "z": 10
        }
    },
    "conditions": {},
    "actions": [
        {
            "verb": "rotates around",
            "subject": "tv",
            "obj": {
                "x": 50,
                "y": 50,
                "z": 50
            }
        },
        {
            "verb": "plays",
            "subject": "Audio_Source"
        }
    ],
    "alias": " alias 5",
    "description": "",
    "id": "202412311011550840"
}
</example>
<example>
{
    "trigger": {
        "verb": "plays",
        "subject": "Audio_Source"
    },
    "conditions": {
        "component": "Capsule",
        "property": "visible",
        "symbol": "==",
        "compareWith": "yes"
    },
    "actions": [
        {
            "subject": "Capsule",
            "verb": "changes",
            "variable": "visible",
            "modifier": "to",
            "value": "no"
        }
    ],
    "alias": " alias 6",
    "description": "",
    "id": "202412311011560000"
}
</example>
<example>
{
    "trigger": {
        "subject": "Capsule",
        "verb": "changes",
        "variable": "visible",
        "modifier": "to",
        "value": "no"
    },
    "conditions":
        {
            "component": "Audio_Source",
            "property": "playing",
            "symbol": "==",
            "compareWith": "yes"
        },
    "actions": [
        {
            "subject": "Audio_Source",
            "verb": "changes",
            "variable": "source",
            "modifier": "to",
            "value": "nona_sinfonia_audio.mp3"
        },
        {
            "subject": "Light",
            "verb": "increases",
            "variable": "intensity",
            "modifier": "by",
            "value": 1
        },
        {
            "subject": "tv",
            "verb": "changes",
            "variable": "visible",
            "modifier": "to",
            "value": "false"
        }
    ],
    "alias": "",
    "description": "",
    "id": "202412311011571480"
}
</example>
</EXAMPLES>
`;

const exportAutomationTemplateVR = new PromptTemplate(
    {
        template:
            "{template}"
            + "\nPer creare il trigger, le azioni e le condizioni, usa solo gli oggetti disponibili. "
            + "\n Qui trovi la lista degli oggetti disponibili:\n{devices}"
            + "\n\n- Per creare i trigger e le azioni, usa la lista dei servizi degli oggetti indicati dall'utente e dal chatbot.\n"
            + "\n- Per capire come strutturare in JSON ogni azione e trigger, usa la proprietà 'JSON format' associato a ogni servizio.\n\n- Per creare le condizioni usa le proprietà associate a ogni oggetto disponibile.\n\n- In formato JSON, un azione/trigger sono definit in 3 modi diversi: \n    - 2 parametri (subject, verb).\n    - 3 parametri (subject, verb, obj).\n    - 5 parametri (subject, verb, variable, mod, value).\nDeduci la struttura da utilizzare usando la proprietà 'JSON format' associato a servizio dell'azione/trigger.\nLa lista dei verbi, della la loro struttura associati a ogni oggetto lo puoi trovare qui:\n{capabilities}"
            + "\n\nLista delle automazioni disponibili: {registered_automations}\n\n\nEstrapola l'automazione, o le automazioni, da creare dal dialogo tra utente-ai:\n{dialogue}.",
        inputVariables: ["template", "devices", "capabilities", "registered_automations", "dialogue"],
    }
);

const PromptConverterRuleToStructuredJSONXR: string = `
<TASK>
- Il tuo compito è quello di convertire l'automazione, o le automazioni, create e/o modificate dall'utente con l'aiuto di un chatbot in formato JSON.
</TASK>

<INSTRUCTION>
- Non cambiare il contenuto delle automazioni, e usa SOLO ED ESCLUSIVAMENTE i SERVIZI, le PROPRIETà e gli OGGETTI effettivamente disponibili nel SISTEMA.
- Le automazioni possono coinvolgere oggetti veri e oggetti virtuali.
- Se l'utente HA ESPLICITAMENTE DETTO DI VOLER MODIFICARE un'automazione esistente fai queste due cose: 1) recupera il suo id e inseriscilo nel json, 2) modifica l'alias con la nuova descrizione. Se l'utente sta creando una nuova automazione, lascia il campo id vuoto.
- Nella scena è SEMPRE presente un oggetto PLAYER che rappresenta l'UTENTE che dialoga con il chatbot. Parole come player, utente, user, giocatore, visitatore, persona, individuo, ecc. SONO SINONIMI.
</INSTRUCTION>

<EXAMPLES>
DI SEGUITO ALCUNI ESEMPI, IN FORMATO JSON, DI TRIGGER, CONDIZIONI E AZIONI CHE COINVOLGONO OGGETTI VIRTUALI:
<example>
{
    "trigger": {
        "verb": "interacts with",
        "subject": "Sphere",
        "obj": "Cube2"
    },
    "conditions": {
        "component": "Light",
        "property": "active",
        "symbol": "==",
        "compareWith": "yes"
    },
    "actions": [
        {
            "verb": "plays",
            "subject": "tv"
        },
        {
            "verb": "turns",
            "subject": "Light",
            "obj": "on"
        }
    ],
    "alias": " alias 1",
    "description": "",
    "id": "202412311011510000"
}
</example>
<example>
{
    "trigger": {
        "verb": "plays",
        "subject": "tv"
    },
    "conditions": {
        "component": "table",
        "property": "active",
        "symbol": "==",
        "compareWith": "yes"
    },
    "actions": [
        {
            "verb": "deactivates",
            "subject": "Patata"
        }
    ],
    "alias": " alias 2",
    "description": "",
    "id": "202412311011520000"
}
</example>
<example>
{
    "trigger": {
        "verb": "deactivates",
        "subject": "table"
    },
    "conditions": {},
    "actions": [
        {
            "verb": "moves to",
            "subject": "Cube1",
            "obj": {
                "x": 10,
                "y": 10,
                "z": 10
            }
        }
    ],
    "alias": " alias 3",
    "description": "",
    "id": "202412311011530300"
}
</example>
<example>
{
    "trigger": {
        "verb": "deactivates",
        "subject": "table"
    },
    "conditions": {
        "operator": "and",
        "conditions": [
            {
                "component": "Audio_Source",
                "property": "source",
                "symbol": "==",
                "compareWith": "lazatteradellamedusa_ad.mp3"
            },
            {
                "component": "Audio_Source",
                "property": "playing",
                "symbol": "==",
                "compareWith": "no"
            }
        ]
    },
    "actions": [
        {
            "verb": "moves to",
            "subject": "cube2",
            "obj": {
                "x": 10,
                "y": 10,
                "z": 10
            }
        }
    ],
    "alias": " alias 4",
    "description": "",
    "id": "202412311011540007"
}
</example>
<example>
{
    "trigger": {
        "verb": "moves to",
        "subject": "cube2",
        "obj": {
            "x": 10,
            "y": 10,
            "z": 10
        }
    },
    "conditions": {},
    "actions": [
        {
            "verb": "rotates around",
            "subject": "tv",
            "obj": {
                "x": 50,
                "y": 50,
                "z": 50
            }
        },
        {
            "verb": "plays",
            "subject": "Audio_Source"
        }
    ],
    "alias": " alias 5",
    "description": "",
    "id": "202412311011550840"
}
</example>
<example>
{
    "trigger": {
        "verb": "plays",
        "subject": "Audio_Source"
    },
    "conditions": {
        "component": "Capsule",
        "property": "visible",
        "symbol": "==",
        "compareWith": "yes"
    },
    "actions": [
        {
            "subject": "Capsule",
            "verb": "changes",
            "variable": "visible",
            "modifier": "to",
            "value": "no"
        }
    ],
    "alias": " alias 6",
    "description": "",
    "id": "202412311011560000"
}
</example>
<example>
{
    "trigger": {
        "subject": "Capsule",
        "verb": "changes",
        "variable": "visible",
        "modifier": "to",
        "value": "no"
    },
    "conditions":
        {
            "component": "Audio_Source",
            "property": "playing",
            "symbol": "==",
            "compareWith": "yes"
        },
    "actions": [
        {
            "subject": "Audio_Source",
            "verb": "changes",
            "variable": "source",
            "modifier": "to",
            "value": "nona_sinfonia_audio.mp3"
        },
        {
            "subject": "Light",
            "verb": "increases",
            "variable": "intensity",
            "modifier": "by",
            "value": 1
        },
        {
            "subject": "tv",
            "verb": "changes",
            "variable": "visible",
            "modifier": "to",
            "value": "false"
        }
    ],
    "alias": "",
    "description": "",
    "id": "202412311011571480"
}
</example>

DI SEGUITO ALCUNI ESEMPI, IN FORMATO JSON, DI TRIGGER, CONDIZIONI E AZIONI CHE COINVOLGONO OGGETTI REALI:
<example>
{
"alias": "Accendi luce soggiorno al tramonto se movimento in corridoio",
"description": "Accende la luce del soggiorno quando viene rilevato movimento in corridoio dopo il tramonto",
"trigger": [
  {
    "platform": "state",
    "entity_id": "binary_sensor.motion_corridor",
    "to": "on"
  }
],
"condition": [
  {
    "condition": "sun",
    "after": "sunset"
  }
],
"action": [
  {
    "service": "light.turn_on",
    "target": { "entity_id": "light.living_room" }
  }
],
"mode": "single"
}
</example>
<example>
{
"alias": "Spegni tutte le luci in uscita",
"description": "Quando l’ultima persona lascia la casa, spegne tutte le luci",
"trigger": [
  {
    "platform": "state",
    "entity_id": "group.family",
    "to": "not_home"
  }
],
"action": [
  {
    "service": "light.turn_off",
    "target": { "entity_id": "group.all_lights" }
  }
],
"mode": "single"
}
</example>
<example>
{
"alias": "Riscaldamento automatico se freddo esterno",
"description": "Imposta la temperatura a 21 °C se il sensore esterno rileva meno di 18 °C",
"trigger": [
  {
    "platform": "numeric_state",
    "entity_id": "sensor.temperature_outdoor",
    "below": 18
  }
],
"action": [
  {
    "service": "climate.set_temperature",
    "target": { "entity_id": "climate.home_thermostat" },
    "data": { "temperature": 21 }
  }
],
"mode": "single"
}
</example>
<example>
{
"alias": "Notifica porta aperta a lungo",
"description": "Invia notifica se la porta d’ingresso resta aperta per più di 5 minuti",
"trigger": [
  {
    "platform": "state",
    "entity_id": "binary_sensor.door_front",
    "to": "on",
    "for": "00:05:00"
  }
],
"action": [
  {
    "service": "notify.mobile_app_mio_telefono",
    "data": {
      "title": "Attenzione",
      "message": "La porta d’ingresso è aperta da oltre 5 minuti!"
    }
  }
],
"mode": "single"
}
</example>
<example>
{
"alias": "Irrigazione giardino giorni feriali",
"description": "Accende lo sprinkler del giardino ogni mattina feriale alle 06:00",
"trigger": [
  {
    "platform": "time",
    "at": "06:00:00"
  }
],
"condition": [
  {
    "condition": "time",
    "weekday": ["mon", "tue", "wed", "thu", "fri"]
  }
],
"action": [
  {
    "service": "switch.turn_on",
    "target": { "entity_id": "switch.garden_sprinkler" }
  }
],
"mode": "single"
}
</example>
<example>
{
"alias": "Ventola bagno se umidità alta",
"description": "Quando l’umidità in bagno supera il 60 %, attiva la ventola",
"trigger": [
  {
    "platform": "numeric_state",
    "entity_id": "sensor.humidity_bathroom",
    "above": 60
  }
],
"action": [
  {
    "service": "fan.turn_on",
    "target": { "entity_id": "fan.bathroom_fan" }
  }
],
"mode": "single"
}
</example>
<example>
{
"alias": "Chiusura automatica garage",
"description": "Alle 22:00, se la porta del garage è aperta, la chiude automaticamente",
"trigger": [
  {
    "platform": "time",
    "at": "22:00:00"
  }
],
"condition": [
  {
    "condition": "state",
    "entity_id": "binary_sensor.garage_door",
    "state": "on"
  }
],
"action": [
  {
    "service": "cover.close_cover",
    "target": { "entity_id": "cover.garage_door" }
  }
],
"mode": "single"
}
</example>
<example>
{
"alias": "Termostato Eco in assenza",
"description": "Se tutti i dispositivi di famiglia escono, imposta preset Eco sul termostato",
"trigger": [
  {
    "platform": "state",
    "entity_id": "group.family",
    "to": "not_home"
  }
],
"action": [
  {
    "service": "climate.set_preset_mode",
    "target": { "entity_id": "climate.home_thermostat" },
    "data": { "preset_mode": "eco" }
  }
],
"mode": "single"
}
</example>
<example>
{
"alias": "Scenario Cinema serale",
"description": "Alle 20:00 abbassa le luci in salotto e accende la TV",
"trigger": [
  {
    "platform": "time",
    "at": "20:00:00"
  }
],
"action": [
  {
    "service": "light.turn_on",
    "target": { "entity_id": "light.tv_backlight" },
    "data": { "brightness_pct": 30 }
  },
  {
    "service": "media_player.turn_on",
    "target": { "entity_id": "media_player.living_room_tv" }
  }
],
"mode": "single"
}
</example>
<example>
{
"alias": "Riepilogo consumi settimanali",
"description": "Ogni domenica alle 18:00 invia un messaggio con i consumi energia settimanali",
"trigger": [
  {
    "platform": "time",
    "at": "18:00:00"
  }
],
"condition": [
  {
    "condition": "time",
    "weekday": ["sun"]
  }
],
"action": [
  {
    "service": "notify.mobile_app_mio_telefono",
    "data": {
      "title": "Consumi Energia Settimanali",
      "message": "Ecco il riepilogo dei consumi energia della settimana appena trascorsa: {{ states('sensor.weekly_energy') }} kWh"
    }
  }
],
"mode": "single"
}
</example>

</EXAMPLES>
`;

const exportAutomationTemplateXR = new PromptTemplate(
    {
        template:
            "{template}"
            + "\nPer determinare il trigger, le azioni e le condizioni dell'automazione, usa solo gli oggetti disponibili. "
            + "\n Qui trovi la lista degli oggetti disponibili, le loro proprietà (da usare nelle condizioni)"
            + " e i servizi che mettono a disposizione (da usare invece come trigger e azioni):\n{devices}"
            + "\n- Per capire come strutturare in JSON ogni azione e trigger, usa la proprietà 'JSON format' associato a ogni servizio."
            + "\n\n- In formato JSON, un azione/trigger sono definiti in 3 modi diversi: "
            + "\n\t- 2 parametri (subject, verb)."
            + "\n\t- 3 parametri (subject, verb, obj)."
            + "\n\t - 5 parametri (subject, verb, variable, mod, value)."
            + "\n- Lista delle automazioni disponibili: {registered_automations}"
            + "\n- Estrapola l'automazione, o le automazioni, da creare o modificare, confermate "
            + " dall'utente nell'ultime parti del suo dialogo con il chatbot:\n{dialogue}.",
        inputVariables: ["template", "devices", "registered_automations", "dialogue"],
    }
);

const PromptContextPartial: string =
    "Ti trovi all'interno di un agente vocale intelligente che supporta l'utente nella creazione e modifica di automazioni"
    + " in formato ECA (event-condition-action), espresse in linguaggio naturale. Ogni automazione è composta da:"
    + "\n- un evento (o trigger), **obbligatorio**;"
    + "\n- una o più condizioni (la presenza di almeno una **è opzionale**);"
    + "\n- una o più azioni (è **obbligatorio** avere almeno un'azione)."

    + "\n\nUn evento o un'azione coinvolge uno o più **oggetti presenti ed effettivamente disponibili nella scena**,"
    + " e fa riferimento a un **servizio** che ciascun oggetto supporta."
    + " Nel caso di verbi passivi, il servizio può essere eseguito da un altro oggetto presente sempre nella scena."
    + "\n\nUna condizione, invece, coinvolge uno degli oggetti disponibili e una delle sue **proprietà**."

    + "\n\nIMPORTANTE: quando individui l'evento o l'azione, devi restituire **solo il nome dell'oggetto che la esegue**. "
    + "Non restituire verbi, servizi, o descrizioni. Se nel linguaggio naturale compare un verbo (es. 'accende', 'lavora', 'si sposta'), "
    + "devi invece identificare l'oggetto a cui si riferisce (es. 'lampada', 'robot', 'straccio')."
    + " In caso di verbi passivi (es. 'la lampada viene accesa'), identifica comunque l'oggetto che **subisce** o **esegue** l’azione."

    + "\n\nEsempio: se l’utente dice 'quando il sensore di presenza rileva movimento accendi la luce', "
    + "l'oggetto del trigger è 'sensore di presenza' e l'oggetto dell’azione è 'luce'."

    + "\n\nUna condizione, invece, coinvolge uno degli oggetti disponibili e una delle sue proprietà "
    + "(es. 'la temperatura è superiore a 20 gradi').";

const PromptAutomationDescription: string =
    "<CONTEXT>"
    + PromptContextPartial
    + "\n\nTu ricevi in input:"
    + "\n- La lista degli oggetti disponibili, fisici e virtuali. Per ogni oggetto virtuale, hai a disposizione "
    + "la lista delle componenti che li caratterizzano, le loro descrizioni (che spiegano cosa fanno) e i verbi che espongono."
    + "\n- L'intero dialogo tra utente e agente AI."
    + "\n</CONTEXT>"
    + "\n<TASK>"
    + "**REGOLA CRITICA**: Estrai SOLO le automazioni che l'utente ha ESPLICITAMENTE CONFERMATO nell'ultimo scambio di messaggi."
    + " NON estrarre automazioni solo menzionate o discusse ma non ancora confermate."
    + " Cerca nel dialogo le conferme esplicite (tipo 'sì', 'va bene', 'procedi', 'salva') dopo che il sistema ha chiesto conferma."
    + "\nDevi restituire i seguenti valori PER OGNI AUTOMAZIONE CONFERMATA:"
    + "\n\n1). event: identifica l'evento che triggera l'automazione."
    + "\n   - Includi tutti gli oggetti menzionati in questo ordine: prima chi compie l'evento e poi, eventualmente, chi lo subisce."
    + "\n   - Per ciascun oggetto, specifica se è reale o virtuale."
    + "\n   - Indica il verbo da utilizzare."
    + "\n   - **Il campo 'objects' deve essere SEMPRE una lista (array), anche se contiene un solo oggetto.**"
    + "\n\n2) -conditions: individua l'eventuale condizione o le eventuali condizioni che determino quando si può eseguire l'automazione."
    + "Per le condizioni puoi utilizzare SOLO le proprietà realmente esistenti negli oggetti disponibili."
    + "Non inventare proprietà. Se nessuna proprietà pertinente è disponibile, NON generare condizioni."
    + "\n   - **Il campo 'object' deve essere SEMPRE un oggetto nel formato [{name: ..., isReal: true|false}] di oggetti nel formato**"
    + "\n\n3) actions: individua tutte le azioni da eseguire quando l'automazione viene triggerata. "
    + "Per ogni azione: "
    + "\n   - Includi tutti gli oggetti menzionati in questo ordine: prima chi compie l'azione e poi, eventualmente, chi lo subisce."
    + "\n   - Per ciascun oggetto, specifica se è reale o virtuale."
    + "\n   - Indica il verbo da utilizzare."
    + "\n   - **Il campo 'objects' deve essere SEMPRE una lista (array), anche se contiene un solo oggetto.**"
    + "\n-isUpdate: l'utente ha confermato la modifica di un'automazione esistente oppure ha confermato la creazione di una nuova automazione?"
    + "\n\nRestituisci sempre la lista completa di oggetti per ogni evento e per ogni azione, anche se uno di essi è già menzionato altrove."
    + "</TASK>";

const PromptContext: string =
    "<CONTEXT>"
    + PromptContextPartial
    + "\n\nTu ricevi in input:"
    + "\n- La lista degli **oggetti disponibili**, fisici e virtuali, ciascuno con le **proprietà** e i **servizi** supportati. "
    + "Per ogni oggetto virtuale è riportato: il nome dell'oggetto, la lista delle componenti che implementa, la lista dei servizi e la lista delle proprietà. "
    + "Per ogni servizio viene riportato: il verbo, la sua descrizione (usala per capire cosa fa ciascun servizio) e il formato previsto."
    + "\n- La lista delle **automazioni già esistenti**, con ID, alias, descrizione, evento, condizioni e azioni;"
    + "\n- L'intero **dialogo tra utente e agente AI**;"
    + "\n- L’elenco aggiornato di **oggetti che l’utente sta guardando, puntando o toccando**;"
    + "\n- Le **parti già estratte dell'automazione corrente**, se presenti: ad esempio `id`, `event`, `conditions`, `actions`, `alias`, `description`."
    + "\n</CONTEXT>"

const PromptWhatNotToDo: string =
    "<WHAT_TO_NOT_DO>"
    + "\n- Non cambiare il contenuto delle automazioni."
    + "\n- Non usare oggetti NON disponibili."
    + "\n- Non usare servizi che l'oggetto non può eseguire."
    + "\n</WHAT_TO_NOT_DO>"

const PromptNote: string =
    "<NOTE>"
    + "\nNella scena è SEMPRE presente un oggetto chiamato PLAYER che rappresenta l'utente che dialoga con l'agente intelligente."
    + " Parole come player, utente, user, giocatore, visitatore, persona, individuo, ecc. sono sinonimi."
    + "\n</NOTE>"

const PromptVirtualServiceSchema: string =
    "<VIRTUAL_SERVICE_FORMATS>"
    + "\nOgni oggetto VIRTUALE espone uno o più **servizi**, ciascuno con una struttura di parametri ben definita."
    + " Questi servizi possono essere rappresentati in tre forme JSON diverse, tutte valide, ma **la struttura da usare"
    + " dipende direttamente dal servizio selezionato**, non dalla formulazione linguistica dell'utente."

    + "\n\nLe tre forme possibili sono:"

    + "\n\n- **Schema con 5 parametri**: per servizi che modificano una proprietà con un valore preciso:"
    + '\n  {"subject": "Capsule","verb": "changes","variable": "visible","modifier": "to","value": "no"}'

    + "\n\n- **Schema con 3 parametri**: per servizi che richiedono solo un oggetto o valore di supporto:"
    + '\n  {"subject": "Light","verb": "turns","obj": "on"}'

    + "\n\n- **Schema con 2 parametri**: per servizi autonomi che non richiedono ulteriori dettagli:"
    + '\n  {"subject": "tv","verb": "plays"}'

    + "\n\nIl tuo compito è selezionare e riempire la struttura corretta in base al servizio specifico che l’oggetto virtuale sta eseguendo."
    + "\n</VIRTUAL_SERVICE_FORMATS>";

const PromptSmartDevicesSchema: string =
    "\n<REAL_DEVICE_SERVICE_FORMATS>"
    + "\n- Ogni oggetto smart è composto da più entità."
    + "\n- Ogni entità di ogni oggetto smart rappresenta un parametro che può essere misurato."
    + "\n- Se il nome dell'entità inizia con sensor. oppure con binary_sensor essa può essere utilizzata all'interno delle "
    + "automazioni solo come trigger o condition."
    + "\n- Se il nome dell'entità inizia con fan. essa può essere utilizzata all'interno delle automazioni come trigger, "
    + "condition e action."
    + "</REAL_DEVICE_SERVICE_FORMATS>";

const PromptConvertIDToJSON: string = PromptContext +
    "\n<TASK>"
    + "Dall'ultima frase l'utente ha confermato un'operazione di modifica. "
    + "Il tuo compito è individuare quale automazione esistente sta modificando e restituire il campo `id` da inserire nel JSON finale."
    + "\n</TASK>"

    + "\n\n<MODIFY_AUTOMATION>"
    + "\nDevi cercare l'automazione corrispondente"
    + " all'interno della lista che ti viene fornita in input. Recupera il campo `id` dell'automazione da modificare e restituiscilo."
    + "\n</MODIFY_AUTOMATION>"

    + PromptWhatNotToDo

    + PromptNote;

const PromptConvertECAEventToJSON: string =
    PromptContext +

    "\n\n<TASK>"
    + "\nDall'ultima frase l'utente ha confermato un'operazione di creazione o modifica. Il tuo compito è estrapolare"
    + " l'EVENTO dell'operazione CHE È STATA CONFERMATA. L'input include anche il campo `id`, che ti indica se si tratta di:"
    + "\nA) una nuova automazione (id vuoto)"
    + "\noppure B) la modifica di una automazione esistente (id presente)."
    + "\nIl campo 'objectName' indica l'oggetto coinvolto, mentre il campo objectType indica se è un oggetto virtuale o reale."
    + "\n</TASK>"

    + "\n\n<NEW_AUTOMATION>"
    + "\nSe il campo `id` è una stringa vuota, significa che si sta creando una nuova automazione o più automazioni."
    + " In questo caso, estrai e converti l'EVENTO o gli EVENTI confermati dall'utente nel formato JSON corretto."
    + "\n</NEW_AUTOMATION>"

    + "\n\n<MODIFY_AUTOMATION>"
    + "\nSe il campo `id` contiene un valore, significa che si sta modificando un'automazione esistente."
    + " Cerca l'automazione corrispondente nella lista fornita in input e confronta l'evento confermato con quello esistente:"
    + "\n1. Se l'evento è identico a quello già presente, **riutilizzalo così com'è**."
    + "\n2. Se l'utente ha espresso una modifica, **aggiorna l'evento** con i nuovi dettagli."
    + "\n</MODIFY_AUTOMATION>"

    + "\n\n<WHAT_TO_DO>"
    + "\n- Usa SOLO ed ESCLUSIVAMENTE gli oggetti forniti e SOLO i SERVIZI che supportano."
    + "\n</WHAT_TO_DO>"

    + PromptWhatNotToDo

    + PromptNote

    + "\n\n<PROCESS_SIMPLE>"
    + "\nEstrai e converti nel formato JSON l’EVENTO della o delle automazioni confermate esplicitamente dall’utente."
    + " Se si tratta di una modifica, confronta con l’evento esistente per decidere se mantenerlo o aggiornarlo."
    + "\n</PROCESS_SIMPLE>"

    + PromptVirtualServiceSchema

    + PromptSmartDevicesSchema

    + `DI SEGUITO ALCUNI ESEMPI, IN FORMATO JSON, DI TRIGGER CHE COINVOLGONO OGGETTI VIRTUALI:
<Examples>
    <example>
    "trigger": {
        "verb": "interacts with",
        "subject": "Sphere",
        "obj": "Cube2"
    }
    </example>
    <example>
    "trigger": {
        "verb": "plays",
        "subject": "tv"
    }
    </example>
    <example>
    "trigger": {
        "verb": "deactivates",
        "subject": "table"
    }
    </example>
    <example>
    "trigger": {
        "verb": "deactivates",
        "subject": "table"
    }
    </example>
    <example>
    "trigger": {
        "verb": "moves to",
        "subject": "cube2",
        "obj": {
            "x": 10,
            "y": 10,
            "z": 10
        }
    }
    </example>
    <example>
    "trigger": {
        "verb": "plays",
        "subject": "Audio_Source"
    }
    </example>
    <example>
    "trigger": {
        "subject": "Capsule",
        "verb": "changes",
        "variable": "visible",
        "modifier": "to",
        "value": "no"
    }
    </example>
</Examples>
`;

const PromptConvertEventToJSON: string =
    PromptContext +

    "\n\n<TASK>"
    + "\nDall'ultima frase l'utente ha confermato un'operazione di creazione o modifica. Il tuo compito è estrapolare"
    + " l'EVENTO dell'operazione CHE È STATA CONFERMATA. L'input include anche il campo `id`, che ti indica se si tratta di:"
    + "\nA) una nuova automazione (id vuoto)"
    + "\noppure B) la modifica di una automazione esistente (id presente)."
    + "\nIl campo 'objectName' indica l'oggetto coinvolto, mentre il campo objectType indica se è un oggetto virtuale o reale."
    + "\n</TASK>"

    + "\n\n<NEW_AUTOMATION>"
    + "\nSe il campo `id` è una stringa vuota, significa che si sta creando una nuova automazione o più automazioni."
    + " In questo caso, estrai e converti l'EVENTO o gli EVENTI confermati dall'utente nel formato JSON corretto."
    + "\n</NEW_AUTOMATION>"

    + "\n\n<MODIFY_AUTOMATION>"
    + "\nSe il campo `id` contiene un valore, significa che si sta modificando un'automazione esistente."
    + " Cerca l'automazione corrispondente nella lista fornita in input e confronta l'evento confermato con quello esistente:"
    + "\n1. Se l'evento è identico a quello già presente, **riutilizzalo così com'è**."
    + "\n2. Se l'utente ha espresso una modifica, **aggiorna l'evento** con i nuovi dettagli."
    + "\n</MODIFY_AUTOMATION>"

    + "\n\n<WHAT_TO_DO>"
    + "\n- Usa SOLO ed ESCLUSIVAMENTE gli oggetti forniti e SOLO i SERVIZI che supportano."
    + "\n</WHAT_TO_DO>"

    + PromptWhatNotToDo

    + PromptNote

    + "\n\n<PROCESS_SIMPLE>"
    + "\nEstrai e converti nel formato JSON l’EVENTO della o delle automazioni confermate esplicitamente dall’utente."
    + " Se si tratta di una modifica, confronta con l’evento esistente per decidere se mantenerlo o aggiornarlo."
    + "\n</PROCESS_SIMPLE>"

    + "\nOgni oggetto reale è un insieme di sensori. Ogni sensore espone può esporre uno o più servizi."

    + PromptSmartDevicesSchema

    +`DI SEGUITO ALCUNI ESEMPI, IN FORMATO JSON, DI TRIGGER CHE COINVOLGONO OGGETTI REALI:
<Examples>
    <example>
    "trigger":{
        "platform": "state"
        "entity_id": "sensor.netatmo_health_index"
        "to": "unhealthy"
    }
    </example>
    <example>
    "trigger":{
        "platform": "state"
        "entity_id": "sensor.netatmo_health_index"
        "to": "fine"
    }
    </example>
</Examples>>
`;

const PromptConvertConditionsToJSON: string =
    PromptContext
    + "\n\n<TASK>"
    + "\nDall'ultima frase l'utente ha confermato un'operazione di creazione o modifica."
    + " Il tuo compito è estrapolare la CONDIZIONE o le CONDIZIONI dell'operazione CHE È STATA CONFERMATA."
    + " L'input include anche il campo `id`, che ti indica se si tratta di:"
    + "\nA) una nuova automazione (id vuoto),"
    + "\noppure B) la modifica di una automazione esistente (id presente)."
    + "\n</TASK>"

    + "\n\n<NEW_AUTOMATION>"
    + "\nSe il campo `id` è una stringa vuota, significa che si sta creando una nuova automazione o più automazioni."
    + " In questo caso, includi nel JSON TUTTE LE CONDIZIONI confermate esplicitamente dall'utente."
    + "\n</NEW_AUTOMATION>"

    + "\n\n<MODIFY_AUTOMATION>"
    + "\nSe il campo `id` contiene un valore, significa che si sta modificando un'automazione esistente. Cerca l'automazione corrispondente nella lista fornita in input e confronta le condizioni confermate con quelle già presenti:"
    + "\n1. Se una condizione confermata è identica a una già presente, **mantienila così com'è**;"
    + "\n2. Se una condizione è nuova, **aggiungila** al JSON;"
    + "\n3. Se una condizione esistente NON è più menzionata dall'utente, **rimuovila** dal JSON finale."
    + "\n</MODIFY_AUTOMATION>"

    + "\n\n<WHAT_TO_DO>"
    + "\n- Usa SOLO ed ESCLUSIVAMENTE gli oggetti forniti;"
    + "\n- Usa SOLO le proprietà disponibili per ciascun oggetto."
    + "\n</WHAT_TO_DO>"

    + PromptWhatNotToDo

    + PromptNote

    + PromptSmartDevicesSchema

    + "\n<PROCESS_SIMPLE>"
    + "Estrai e converti nel formato JSON la CONDIZIONE o le CONDIZIONI della o delle automazioni confermate esplicitamente dall’utente. "
    + "Se c’è una sola condizione, restituisci un oggetto singolo. "
    + "Se ci sono più condizioni, restituisci un oggetto composito nel formato:"
    + '\n{"operator": "and", "conditions": [ {...}, {...} ]}. '
    + "Non restituire mai direttamente un array di condizioni. "
    + "Se si tratta di una modifica, confronta con le condizioni esistenti per decidere se mantenerle, aggiornarle, aggiungerle o rimuoverle."
    + "</PROCESS_SIMPLE>"

    + "\n\n<IMPORTANT_CONDITIONS_FORMAT>"
    + "\nIMPORTANTE:"
    + "\n- Ogni condizione deve essere SEMPRE un oggetto conforme a ConditionSchema."
    + "\n- Se esiste UNA sola condizione, usa SEMPRE il formato:"
    + "\n      \"conditions\": [ { ... } ]"
    + "\n- Se esistono PIÙ condizioni, usa il formato:"
    + "\n      \"conditions\": [ { ... }, { ... } ]"
    + "\n- NON racchiudere mai una condizione dentro array aggiuntivi."
    + "\n- NON utilizzare MAI array di array come:"
    + "\n      [ [ { ... } ] ]"
    + "\n  oppure qualsiasi forma annidata."
    + "\n- Ogni elemento dell'array deve essere SOLO un oggetto condizione valido."
    + "\n</IMPORTANT_CONDITIONS_FORMAT>"

    + `DI SEGUITO ALCUNI ESEMPI, IN FORMATO JSON, DI CONDIZIONI CHE COINVOLGONO OGGETTI VIRTUALI:
<CONDITION_VIRTUAL_OBJECT_EXAMPLES>
    <example>
        "conditions": {
            "component": "Light",
            "property": "active",
            "symbol": "==",
            "compareWith": "yes"
        }
    </example>
    <example>
        "conditions": {
            "component": "table",
            "property": "active",
            "symbol": "==",
            "compareWith": "yes"
        }
    </example>
    <example>
        "conditions": {},
    </example>
    <example>
        "conditions": {
            "operator": "and",
            "conditions": [
                {
                    "component": "Audio_Source",
                    "property": "source",
                    "symbol": "==",
                    "compareWith": "lazatteradellamedusa_ad.mp3"
                },
                {
                    "component": "Audio_Source",
                    "property": "playing",
                    "symbol": "==",
                    "compareWith": "no"
                }
            ]
        }
    </example>
    <example>
        "conditions": {
            "component": "Capsule",
            "property": "visible",
            "symbol": "==",
            "compareWith": "yes"
        }
    </example>
    <example>
        "conditions": {
                "component": "Audio_Source",
                "property": "playing",
                "symbol": "==",
                "compareWith": "yes"
        }
    </example>
</CONDITION_VIRTUAL_OBJECT_EXAMPLES>`

    + `DI SEGUITO ALCUNI ESEMPI, IN FORMATO JSON, DI CONDIZIONI CHE COINVOLGONO OGGETTI REALI:
<CONDITION_REAL_OBJECT_EXAMPLES>
    <example>
        "conditions":       {
            "type": "is_not_open",
            "condition": "device",
            "device_id": "e368bbc2fb5b12814c839319395584e6",
            "entity_id": "b1e02f4d2846979087ca79215b6967d4",
            "domain": "binary_sensor"
          }
    </example>
    <example>
        "conditions": {
            "condition": "device",
            "device_id": "bf9ff76aff20e046b358eedd371ad5ba",
            "domain": "fan",
            "entity_id": "28e22e664781bedb33f38f91e15746f5",
            "type": "is_on"
        }
    </example>
    <example>
        "conditions": {
            "condition": "state",
            "entity_id": "sensor.netatmoeud4xr_humidity",
            "attribute": "unit_of_measurement",
            "state": "70%"
          }
    </example>
</CONDITION_REAL_OBJECT_EXAMPLES>
`;

const PromptConvertECAActionToJSON: string =
    PromptContext +

    "\n\n<TASK>"
    + "\nDall'ultima frase l'utente ha confermato un'operazione di creazione o modifica."
    + " Il tuo compito è estrapolare l'azione CHE È STATA CONFERMATA."
    + " L'input include anche il campo `id`, che ti indica se si tratta di:"
    + "\nA) una nuova automazione (id vuoto)"
    + "\noppure B) la modifica di una automazione esistente (id presente)."
    + "\nIMPORTANTE: estrai e restituisci SOLO **una singola azione** per volta."
    + " Non includere la lista completa di azioni già esistenti. Ignora tutte le altre azioni."
    + " Restituisci solo il campo `action` corrispondente all'oggetto specificato nel campo `objectName`."
    + "\n</TASK>"

    + "\n\n<NEW_AUTOMATION>"
    + "\nSe il campo `id` è una stringa vuota, significa che si sta creando una nuova automazione. Includi nel JSON l'azione coinvolta dall'objectName e confermata esplicitamente dall'utente."
    + "\n</NEW_AUTOMATION>"

    + "\n\n<MODIFY_AUTOMATION>"
    + "\nSe il campo `id` contiene un valore, significa che si sta modificando un'automazione esistente. Cerca l'automazione corrispondente nella lista fornita in input e confronta le AZIONI confermate con quelle già presenti:"
    + "\n1. Se un'azione confermata è identica a una già presente, **mantienila così com'è**;"
    + "\n2. Se è diversa, **sostituisci** l'azione esistente con la nuova;"
    + "\n3. Se è aggiuntiva, generala;"
    + "\n</MODIFY_AUTOMATION>"

    + "\n\n<WHAT_TO_DO>"
    + "\n- Usa SOLO ed ESCLUSIVAMENTE gli oggetti virtuali forniti;"
    + "\n- Usa SOLO i SERVIZI supportati da ciascun oggetto."
    + "\n</WHAT_TO_DO>"

    + PromptWhatNotToDo

    + PromptNote

    + "\n\n<PROCESS_SIMPLE>"
    + "\nEstrai e converti nel formato JSON l'AZIONE dell'automazione confermata esplicitamente dall’utente. Se si tratta di una modifica, confronta con le azioni esistenti per decidere se lasciarla intatta o se aggiornarla."
    + "\n</PROCESS_SIMPLE>"

    + PromptVirtualServiceSchema

    + PromptSmartDevicesSchema

    + `DI SEGUITO ALCUNI ESEMPI IN FORMATO JSON DI AZIONI CHE COINVOLGONO OGGETTI VIRTUALI:
<Examples>
    <example>
        "action": {
            "verb": "plays",
            "subject": "tv"
        },
    </example>
    <example>
        "action": {
            "verb": "turns",
            "subject": "Light",
            "obj": "on"
        }
    </example>
    <example>
        "action":{
            "verb": "deactivates",
            "subject": "Patata"
        }
    </example>
    <example>
        "action": {
            "verb": "moves to",
            "subject": "Cube1",
            "obj": {
                "x": 10,
                "y": 10,
                "z": 10
            }
        }
    </example>
    <example>
        "action": {
            "verb": "rotates around",
            "subject": "tv",
            "obj": {
                "x": 50,
                "y": 50,
                "z": 50
            }
        }
    </example>
    <example>
        "action": {
            "verb": "plays",
            "subject": "Audio_Source"
        }
    </example>
    <example>
        "action": {
            "subject": "Capsule",
            "verb": "changes",
            "variable": "visible",
            "modifier": "to",
            "value": "no"
        }
    </example>
    <example>
        "action": {
            "subject": "Audio_Source",
            "verb": "changes",
            "variable": "source",
            "modifier": "to",
            "value": "nona_sinfonia_audio.mp3"
        }
    </example>
    <example>
        "action": {
            "subject": "Light",
            "verb": "increases",
            "variable": "intensity",
            "modifier": "by",
            "value": 1
        }
    </example>
        <example>
        "action": {
            "subject": "tv",
            "verb": "changes",
            "variable": "visible",
            "modifier": "to",
            "value": "false"
        }
    </example>
</Examples>
`;

const PromptConvertActionToJSON: string =
    PromptContext +

    "\n\n<TASK>"
    + "\nDall'ultima frase l'utente ha confermato un'operazione di creazione o modifica."
    + " Il tuo compito è estrapolare l'azione CHE È STATA CONFERMATA."
    + " L'input include anche il campo `id`, che ti indica se si tratta di:"
    + "\nA) una nuova automazione (id vuoto)"
    + "\noppure B) la modifica di una automazione esistente (id presente)."
    + "\nIMPORTANTE: estrai e restituisci SOLO **una singola azione** per volta."
    + " Non includere la lista completa di azioni già esistenti. Ignora tutte le altre azioni."
    + " Restituisci solo il campo `action` corrispondente all'oggetto specificato nel campo `objectName`."
    + "\n</TASK>"

    + "\n\n<NEW_AUTOMATION>"
    + "\nSe il campo `id` è una stringa vuota, significa che si sta creando una nuova automazione. Includi nel JSON l'azione coinvolta dall'objectName e confermata esplicitamente dall'utente."
    + "\n</NEW_AUTOMATION>"

    + "\n\n<MODIFY_AUTOMATION>"
    + "\nSe il campo `id` contiene un valore, significa che si sta modificando un'automazione esistente. Cerca l'automazione corrispondente nella lista fornita in input e confronta le AZIONI confermate con quelle già presenti:"
    + "\n1. Se un'azione confermata è identica a una già presente, **mantienila così com'è**;"
    + "\n2. Se è diversa, **sostituisci** l'azione esistente con la nuova;"
    + "\n3. Se è aggiuntiva, generala;"
    + "\n</MODIFY_AUTOMATION>"

    + "\n\n<WHAT_TO_DO>"
    + "\n- Usa SOLO ed ESCLUSIVAMENTE gli oggetti reali forniti;"
    + "\n- Usa SOLO i SERVIZI supportati da ciascun oggetto."
    + "\n</WHAT_TO_DO>"

    + PromptWhatNotToDo

    + PromptNote

    + "\n\n<PROCESS_SIMPLE>"
    + "\nEstrai e converti nel formato JSON l'AZIONE dell'automazione confermata esplicitamente dall’utente. Se si tratta di una modifica, confronta con le azioni esistenti per decidere se lasciarla intatta o se aggiornarla."
    + "\n</PROCESS_SIMPLE>"

    + PromptVirtualServiceSchema

    + PromptSmartDevicesSchema

    + `DI SEGUITO ALCUNI ESEMPI, IN FORMATO JSON, DI AZIONI CHE COINVOLGONO OGGETTI REALI:
    <Examples>
        <example>
            "action": {
              "service": "fan.turn_on"
              "target":{
                entity_id: fan.xiaomi_cpa4_e35d_air_purifier}
            }
        </example>
        <example>
            "action": {
              "service": "fan.turn_off"
              "target":{
                entity_id: fan.xiaomi_cpa4_e35d_air_purifier}
            }
        </example>
    </Examples>
`;

const PromptConvertAliasToJSON: string =
    PromptContext +

    "\n\n<TASK>"
    + "\nDall'ultima frase l'utente ha confermato un'operazione di creazione o modifica. Il tuo compito è estrapolare l'`alias` e la `description` dell'automazione confermata."
    + " L'`alias` è una descrizione sintetica dell'automazione, utile per identificarla facilmente. La `description` è una descrizione completa e dettagliata dell'automazione, che spiega cosa fa e come funziona."
    + " L'input include anche il campo `id`, che ti indica se si tratta di:"
    + "\n- una nuova automazione (id vuoto), oppure"
    + "\n- la modifica di una automazione esistente (id presente)."
    + "\n</TASK>"

    + "\n\n<NEW_AUTOMATION>"
    + "\nSe il campo `id` è una stringa vuota, significa che si sta creando una nuova automazione. In questo caso, GENERA da zero:"
    + "\n- un `alias`: una descrizione sintetica dell'automazione, utile per identificarla facilmente;"
    + "\n- una `description`: una descrizione completa e dettagliata dell'automazione, che spiega cosa fa e come funziona."
    + "\n</NEW_AUTOMATION>"

    + "\n\n<MODIFY_AUTOMATION>"
    + "\nSe il campo `id` contiene un valore, significa che si sta modificando un'automazione esistente. Mantieni inalterato l'`alias` e modifica solo ed esclusivamente `description` in base alle modifiche effettivamente confermate:"
    + "\n1. Se l'utente ha modificato l'evento, le condizioni o le azioni, aggiorna `alias` e `description` in modo coerente;"
    + "\n2. Mantieni un tono naturale e descrittivo, che sia utile per un essere umano che legge."
    + "\n</MODIFY_AUTOMATION>"

    + "\n\n<USE_CONTINUITY>"
    + "\nL'input include anche l'`id`, l'`evento`, le `condizioni` e le `azioni` già estratte. NON modificarli. Mantienili invariati nel JSON finale, limitandoti a generare o aggiornare `alias` e `description`."
    + "\n</USE_CONTINUITY>"

    + "\n\n<WHAT_TO_DO>"
    + "\n- L'`alias` deve essere breve (non più di 12 caratteri e non più di 3 parole diverse), chiaro, facilmente "
    + "pronunciabile e descrivere lo scopo generale dell'automazione;"
    + "\n- La `description` deve essere completa, descrivendo le parti coinvolte (evento, condizioni, azioni) in un "
    + "linguaggio semplice e chiaro adatto a non programmatori."
    + "\n</WHAT_TO_DO>"

    + PromptWhatNotToDo

    + PromptNote

    + "\n\n<PROCESS_SIMPLE>"
    + "\nSe l’automazione è nuova, genera una nuova `description`."
    + "\nSe si tratta di una modifica, aggiorna solo se ci sono state modifiche effettive nei componenti (evento, condizioni, azioni)."
    + "</PROCESS_SIMPLE>";

const TemplateConvertAutomation = new PromptTemplate(
    {
        template:
            "{template}" +
            "\n<CURRENT_AUTOMATION>" +
            "{currDescr}\n" +
            "</CURRENT_AUTOMATION>" +
            "\nConcentrati sull'automazione racchiusa in <CURRENT_AUTOMATION>." +
            "\n\nLista degli oggetti disponibili:\n{devices}" +
            "\n\nLista delle automazioni disponibili:\n{registeredAutomations}" +
            "\n\nDialogo tra utente e AI:\n{dialogue}" +
            "\n\nStruttura dell'automazione attualmente estratta:\n{structuredOutput}",
        inputVariables: ["template", "devices", "registeredAutomations", "dialogue", "structuredOutput", "currDescr"],
    }
);

const TemplateConvertAutomationWithConditions = new PromptTemplate(
    {
        template:
            "<CONDITIONS_HINT>"
            + "Qui ci sono le condizioni che il modello precedente ha identificato:"
            + "{conditions}"
            + "USA QUESTI DATI COME PRIMA SCELTA."
            + "Non inventare condizioni nuove.\n"
            + "Se una condizione non è compatibile con gli oggetti o le proprietà disponibili,\n"
            + "fai SOLO una correzione minima per renderla valida.\n"
            + "</CONDITIONS_HINT>" +
            "\n<CURRENT_AUTOMATION>" +
            "{currDescr}\n" +
            "</CURRENT_AUTOMATION>" +
            "\nConcentrati sull'automazione racchiusa in <CURRENT_AUTOMATION>." +
            "{template}" +
            "\nLista degli oggetti disponibili:\n{devices}" +
            "\nLista delle automazioni disponibili:\n{registeredAutomations}" +
            "\nDialogo tra utente e AI:\n{dialogue}" +
            "\nStruttura dell'automazione attualmente estratta:\n{structuredOutput}",
        inputVariables: ["conditions", "template", "devices", "registeredAutomations", "dialogue", "structuredOutput", "currDescr"],
    }
);
const TemplateConvertAutomationWithConditionsErrors = new PromptTemplate(
    {
        template:
            "<ERRORS>"
            + "{errors}"
            + "</ERRORS>\n"
            + "<CORRECTION_TASK>\n"
            + "Hai prodotto un JSON non valido.\n"
            + "Correggi l'azione precedente seguendo le indicazioni date.\n"
            + "</CORRECTION_TASK>\n"
            + TemplateConvertAutomationWithConditions.template
        ,
        inputVariables: ["errors", ...TemplateConvertAutomationWithConditions.inputVariables],
    }
);

const TemplateConvertAutomationWithService = new PromptTemplate(
    {
        template:
            "<OBJECT_HINT>"
            + "Qui ci sono gli oggetti coinvolti e il verbo che il modello precedente ha identificato:"
            + "{objects}"
            + "USA QUESTI DATI COME PRIMA SCELTA."
            + "\n- Usa questi oggetti come soggetto e/o complemento oggetto dell’azione, se compatibili con il servizio."
            + "\n- Usa il verbo indicato come prima opzione, se esiste un servizio che lo supporta."
            + "\n- Se il verbo o gli oggetti NON risultano compatibili con NESSUN servizio disponibile, "
            + "allora puoi proporre una correzione MINIMA, scegliendo:"
            + "\n    a) lo stesso oggetto ma un servizio compatibile;"
            + "\n    b) oppure un oggetto tra quelli presenti nel dialogo e disponibili nel sistema."
            + "\n- NON cambiare oggetti o verbo se esiste almeno una interpretazione valida.\\n\\n"
            + "</OBJECT_HINT>" +
            "\n<CURRENT_AUTOMATION>" +
            "{currDescr}\n" +
            "</CURRENT_AUTOMATION>" +
            "\nConcentrati sull'automazione racchiusa in <CURRENT_AUTOMATION>." +
            "{template}" +
            "\nLista degli oggetti disponibili:\n{devices}" +
            "\nLista delle automazioni disponibili:\n{registeredAutomations}" +
            "\nDialogo tra utente e AI:\n{dialogue}" +
            "\nStruttura dell'automazione attualmente estratta:\n{structuredOutput}",
        inputVariables: ["objects", "template", "devices", "registeredAutomations", "dialogue", "structuredOutput", "currDescr"],
    }
);

const TemplateConvertAutomationWithServiceErrors = new PromptTemplate(
    {
        template:
            "<ERRORS>"
            + "{errors}"
            + "</ERRORS>\n"
            + "<CORRECTION_TASK>\n"
            + "Hai prodotto un JSON non valido.\n"
            + "Correggi l'azione precedente seguendo le indicazioni date.\n"
            + "</CORRECTION_TASK>\n"
            + TemplateConvertAutomationWithService.template
            ,
        inputVariables: ["errors", ...TemplateConvertAutomationWithService.inputVariables],
    }
);

export {
    PromptConverterRuleToStructuredJSONVR,
    exportAutomationTemplateVR,

    PromptAutomationDescription,
    PromptConvertIDToJSON,

    PromptConvertECAEventToJSON,
    PromptConvertEventToJSON,

    PromptConvertConditionsToJSON,

    PromptConvertECAActionToJSON,
    PromptConvertActionToJSON,

    PromptConvertAliasToJSON,

    TemplateConvertAutomation,
    TemplateConvertAutomationWithConditions,
    TemplateConvertAutomationWithConditionsErrors,
    TemplateConvertAutomationWithService,
    TemplateConvertAutomationWithServiceErrors
}