import {determineApproach, extractPlan, updatePlan} from "../tools/extract-plan";
import assert from "node:assert";
import {getAutomations, getExpressions, getRealVirtualDevicesInfo} from "../tools/hass-getters";

//region examples
const examples = [
    {
        "num_example": 1,
        "type": "BOTTOM-UP",
        "userMessage": "accendi la luce quando sono le 18pm",
        "planFirstAutomation": null
    },
    {
        "num_example": 3,
        "type": "BOTTOM-UP",
        "userMessage": "quando l'utente spruzza lo spruzzino allora la scopa spazza il tavolo",
        "planFirstAutomation": null
    },
    {
        "num_example": 5,
        "type": "BOTTOM-UP",
        "userMessage": "quando il sensore di movimento rileva presenza allora accendi il corridoio",
        "planFirstAutomation": null
    },
    {
        "num_example": 7,
        "type": "BOTTOM-UP",
        "userMessage": "se la porta si apre allora invia una notifica allo smartphone",
        "planFirstAutomation": null
    },
    {
        "num_example": 9,
        "type": "BOTTOM-UP",
        "userMessage": "appena il termometro supera 28 gradi allora accendi il condizionatore",
        "planFirstAutomation": null
    },
    {
        "num_example": 11,
        "type": "BOTTOM-UP",
        "userMessage": "quando il garage si chiude allora spegni le luci esterne",
        "planFirstAutomation": null
    },
    {
        "num_example": 13,
        "type": "BOTTOM-UP",
        "userMessage": "quando il livello batteria del sensore è basso allora manda un avviso",
        "planFirstAutomation": null
    },
    {
        "num_example": 15,
        "type": "BOTTOM-UP",
        "userMessage": "se il balcone è esposto alla luce allora chiudi la tenda automatica",
        "planFirstAutomation": null
    },
    {
        "num_example": 17,
        "type": "BOTTOM-UP",
        "userMessage": "quando il consumo supera 3 kilowatt allora spegni la lavatrice",
        "planFirstAutomation": null
    },
    {
        "num_example": 19,
        "type": "BOTTOM-UP",
        "userMessage": "appena arriva posta nella cassetta allora invia una foto al telefono",
        "planFirstAutomation": null
    },
    {
        "num_example": 21,
        "type": "BOTTOM-UP",
        "userMessage": "se il sensore finestra segnala aperto allora disattiva il riscaldamento",
        "planFirstAutomation": null
    },
    {
        "num_example": 23,
        "type": "BOTTOM-UP",
        "userMessage": "quando l'umidità scende sotto 35 percento allora spegni il deumidificatore",
        "planFirstAutomation": null
    },
    {
        "num_example": 2,
        "type": "TOP-DOWN",
        "userMessage": "prima si pulisce il tavolo e successivamente si può procedere con la pulizia del pavimento e poi vorrei arieggiare la stanza",
        "planFirstAutomation": {
            "plan": {
                "expression": "pulire_tavolo > pulizia_pavimento > arieggiare_stanza",
                "existingAutomations": [],
                "newAutomations": [
                    {
                        "description": "pulire_tavolo"
                    },
                    {
                        "description": "pulizia_pavimento"
                    },
                    {
                        "description": "arieggiare_stanza"
                    }
                ]
            }
        }
    },
    {
        "num_example": 4,
        "type": "TOP-DOWN",
        "userMessage": "prima avvia il robot aspirapolvere poi asciuga il pavimento e infine profuma la stanza",
        "planFirstAutomation": {
            "plan": {
                "expression": "avvia_robot_aspirapolvere > asciuga_pavimento > profuma_stanza",
                "existingAutomations": [],
                "newAutomations": [
                    {
                        "description": "avvia_robot_aspirapolvere"
                    },
                    {
                        "description": "asciuga_pavimento"
                    },
                    {
                        "description": "profuma_stanza"
                    }
                ]
            }
        }
    },
    {
        "num_example": 6,
        "type": "TOP-DOWN",
        "userMessage": "accendi il purificatore oppure apri la finestra a seconda della qualità dell'aria",
        "planFirstAutomation": {
            "plan": {
                "expression": "accendi_purificatore [] apri_finestra",
                "existingAutomations": [],
                "newAutomations": [
                    {
                        "description": "accendi_purificatore"
                    },
                    {
                        "description": "apri_finestra"
                    }
                ]
            }
        }
    },
    {
        "num_example": 8,
        "type": "TOP-DOWN",
        "userMessage": "esegui lavaggio piatti e sanifica il lavello in qualsiasi ordine",
        "planFirstAutomation": {
            "plan": {
                "expression": "lavaggio_piatti |=| sanifica_lavello",
                "existingAutomations": [],
                "newAutomations": [
                    {
                        "description": "lavaggio_piatti"
                    },
                    {
                        "description": "sanifica_lavello"
                    }
                ]
            }
        }
    },
    {
        "num_example": 10,
        "type": "TOP-DOWN",
        "userMessage": "prima chiudi le tapparelle poi abbassa il termostato e dopo attiva la modalità notte",
        "planFirstAutomation": {
            "plan": {
                "expression": "chiudi_le_tapparelle > abbassa_il_termostato > attiva_modalità_notte",
                "existingAutomations": [],
                "newAutomations": [
                    {
                        "description": "chiudi_le_tapparelle"
                    },
                    {
                        "description": "abbassa_il_termostato"
                    },
                    {
                        "description": "attiva_modalità_notte"
                    }
                ]
            }
        }
    },
    {
        "num_example": 12,
        "type": "TOP-DOWN",
        "userMessage": "se piove scegli: asciuga i panni dentro oppure rinvia il ciclo di asciugatura",
        "planFirstAutomation": {
            "plan": {
                "expression": "se_piove [] (asciuga_panni_dentro, rinvia_ciclo_asciugatura)",
                "existingAutomations": [],
                "newAutomations": [
                    {
                        "description": "se_piove"
                    },
                    {
                        "description": "asciuga_panni_dentro"
                    },
                    {
                        "description": "rinvia_ciclo_asciugatura"
                    }
                ]
            }
        }
    },
    {
        "num_example": 14,
        "type": "TOP-DOWN",
        "userMessage": "si deve sanificare l'aria e avviare il deumidificatore, il tutto senza un ordine specifico",
        "planFirstAutomation": {
            "plan": {
                "expression": "sanificare_aria |=| avviare_deumidificatore",
                "existingAutomations": [],
                "newAutomations": [
                    {
                        "description": "sanificare_aria"
                    },
                    {
                        "description": "avviare_deumidificatore"
                    }
                ]
            }
        }
    },
    {
        "num_example": 16,
        "type": "TOP-DOWN",
        "userMessage": "prima riscalda il forno poi cuoci la pizza e infine avvia il timer",
        "planFirstAutomation": {
            "plan": {
                "expression": "riscalda_forno > cuoci_pizza > avvia_timer",
                "existingAutomations": [],
                "newAutomations": [
                    {
                        "description": "riscalda_forno"
                    },
                    {
                        "description": "cuoci_pizza"
                    },
                    {
                        "description": "avvia_timer"
                    }
                ]
            }
        }
    },
    {
        "num_example": 18,
        "type": "TOP-DOWN",
        "userMessage": "accendi la lampada studio oppure attiva la luce soffusa a scelta",
        "planFirstAutomation": {
            "plan": {
                "expression": "accendi_lampada_studio [] attiva_luce_soffusa",
                "existingAutomations": [],
                "newAutomations": [
                    {
                        "description": "accendi_lampada_studio"
                    },
                    {
                        "description": "attiva_luce_soffusa"
                    }
                ]
            }
        }
    },
    {
        "num_example": 20,
        "type": "TOP-DOWN",
        "userMessage": "avvia purificazione acqua e controlla filtro in qualsiasi ordine poi registra i risultati",
        "planFirstAutomation": {
            "plan": {
                "expression": "avvia_purificazione_acqua |=| controlla_filtro > registra_risultati",
                "existingAutomations": [],
                "newAutomations": [
                    {
                        "description": "avvia_purificazione_acqua"
                    },
                    {
                        "description": "controlla_filtro"
                    },
                    {
                        "description": "registra_risultati"
                    }
                ]
            }
        }
    },
    {
        "num_example": 22,
        "type": "TOP-DOWN",
        "userMessage": "prima attiva allarme perimetrale poi chiudi cancello e dopo attiva l'allarme",
        "planFirstAutomation": {
            "plan": {
                "expression": "attiva_allarme_perimetrale > chiudi_cancello > attiva_allarme",
                "existingAutomations": [],
                "newAutomations": [
                    {
                        "description": "attiva_allarme_perimetrale"
                    },
                    {
                        "description": "chiudi_cancello"
                    },
                    {
                        "description": "attiva_allarme"
                    }
                ]
            }
        }
    }
]
//endregion

//region registered automations
const registered_automations = [
    {
        "description": "accendi lampada studio dopo le 18", //accendi_lampada
        "id": "001"
    },
    {
        "description": "Quando l'utente passa lo straccio sul tavolo\n" + // pulire_tavolo
            "se lo straccio è bagnato e imbevuto di sgrassatore\n" +
            "allora il tavolo si pulisce",
        "id": "002"
    },
    {
        "description": "Quando sono fuori casa,\n" + // avvia_robot_aspirapolvere
            "allora accendi il robot aspirapolvere",
        "id": "003"
    },
    {
        "description": "Quando uso lo spruzzino antibatterico sul lavello\n" + // sanifica_lavello
            "e passo lo straccio sul lavello\n" +
            "allora il lavello si pulisce",
        "id": "004"
    },
    {
        "description": "Dopo le 17, attiva la modalità notte. Questa modalità consiste in luce soffuse, il riscaldamento si accende e musica classica", // attivare_modalita_notte
        "id": "005"
    },
    {
        "description": "Quando il livello di co2 supera il 75% avvia il sanificatore d'aria", // sanifica_aria
        "id": "006"
    },
    {
        "description": "Quando arriva l'email con i risultati, estrai i risultati e salvali nel db.", // registrazione_risultati
        "id": "007"
    },
]

const registered_automations_2 = [
    {
        "description": "Quando l'utente passa lo straccio sul tavolo " + // pulire_tavolo - example 02
            "se lo straccio è bagnato e imbevuto di sgrassatore " +
            "allora il tavolo si pulisce",
        "id": "002"
    },

    {
        "description": "Quando sono fuori casa, " + // avvia_robot_aspirapolvere - example 04
            "allora accendi il robot aspirapolvere",
        "id": "004"
    },
    {
        "description": "se si apre la porta di ingresso, avvia il purificatore", //  accendi_purificatore - example 06
        "id": "006"
    },
    {
        "description": "Quando uso lo spruzzino antibatterico sul lavello " + // sanifica_lavello - example 08
            "e passo lo straccio sul lavello " +
            "allora il lavello si pulisce",
        "id": "008"
    },
    {
        "description": "Dopo le 17, accendi le luce in modalità soffusa, accendi il riscaldamento " +
            "e avvia la riproduzione di musica classica", // attiva_modalità_notte - example 10
        "id": "010"
    },
    {
        "description": "quando arriva la notifica email avvia l'asciugatura dei panni", // asciuga_panni_dentro - example 12
        "id": "012"
    },
    {
        "description": "Quando il livello di co2 supera il 75% avvia il sanificatore d'aria", // sanificare_aria - example 14
        "id": "014"
    },
    {
        "description": "Quando arriva la notifica 'avvia forno', allora avvia il riscaldamento del forno", // riscalda_forno - example 16
        "id": "016"
    },
    {
        "description": "accendi lampada studio dopo le 18", // accendi_lampada_studio - example 18
        "id": "018"
    },
    {
        "description": "Quando arriva l'email con i risultati, estrai i risultati e salvali nel db.", // registra_risultati - example 20
        "id": "020"
    },
    {
        "description": "Quando sono le 22:00, attiva l'allarme perimetrale", // attiva_allarme_perimetrale - example 0
        "id": "022"
    },
]

const registered_automations_3 = [
    ...registered_automations_2,
    {
        "description": "Quando l'utente ha finito di pulire il pavimento " + // arieggiare_stanza - example 02 // ma anche 006 apri_finestra
            "se il sensore di finestra segnala la finestra chiusa " +
            "allora apri la finestra",
        "id": "002_b"
    },
    {
        "description": "Quando sono fuori casa, " + // profuma_stanza - example 04
            "e sto tornando dal lavoro, quindi sono passate le 17.30, " +
            "a meno che non sia un giorno feriale, " +
            "allora attiva l'erogatore di profumo automatico, quello al profumo di viola, non di orchidea.",
        "id": "004_b"
    },
    {
        "description": "Quando torno a casa che sono stanco e non ho voglia di sentire nessuno, voglio attivare la lavastoviglie in modalità stealth", // lavaggio_piatti - example 08
        "id": "008_b"
    },
    {
        "description": "Se il consumo energetico odierno supera i 4kW, allora abbassa il termostato di 5 gradi", // abbassa_il_termostato - example 10
        "id": "010_b"
    },
    {
        "description": "Quando arriva la notifica posponi_asciugatura, posponi il ciclo di asciugatura", // rinvia_ciclo_asciugatura
        "id": "024"
    },
    {
        "description": "Quando l'umidità supera il 60% e le finestre sono chiuse, attiva il deumidificatore in modalità automatica", // avviare_deumidificatore
        "id": "026"
    },
    {
        "description": "Quando l'utente preme il pulsante Timer, avvia un timer di 10 minuti", // avvia_timer
        "id": "028"
    },
    {
        "description": "Quando viene rilevato movimento in salotto, se sono passate le 18:00, attiva la luce in modalità soffusa", // attiva_luce_soffusa
        "id": "030"
    },
    {
        "description": "Ogni domenica alle 10, controlla le ore di uso del purificatore; se superano 200 ore, invia notifica di sostituzione filtro", // controlla_filtro
        "id": "032"
    },
    {
        "description": "Quando sono le 18:00, se il cancello è aperto e non ci sono ostacoli, chiudi il cancello", // chiudi_cancello
        "id": "034"
    }
]
//endregion

async function TestExtractApproachNoAutomations(){
    const registered_automations: any = [];
    const registered_expressions: any = {};
    const objects: any = await getRealVirtualDevicesInfo();

    for (const data of examples){
        console.log(`Esempio n°${data.num_example} / ${data.type} / ${data.userMessage}`);
        const approach = await determineApproach(
            data.userMessage,
            registered_automations,
            registered_expressions,
            objects,
        );
        assert(approach?.approach === data.type);
        if(data.type === "TOP-DOWN"){
            const plan = await extractPlan(
                data.userMessage,
                registered_automations,
                registered_expressions,
                objects,
            );
            console.log(JSON.stringify(plan));
        }
        console.log("\n")
    }
}

async function TestExtractApproach_WithAutomations(){
    const registered_expressions: any = {};
    const objects: any = await getRealVirtualDevicesInfo();

    for (const data of examples){
        console.log(`Esempio n°${data.num_example} / ${data.type} / data.userMessage`);
        const approach = await determineApproach(
            data.userMessage,
            "",
            registered_automations,
            registered_expressions,
            objects,
        );
        assert(approach?.approach === data.type);
        if(data.type === "TOP-DOWN"){
            const plan = await extractPlan(
                data.userMessage,
                registered_automations,
                registered_expressions,
                objects,
            );
            console.log(JSON.stringify(plan));
        }
    }
}

async function TestUpdatePlanFirstRule(){
    // @ts-ignore
    const registered_expressions: any = {};
    //const objects: any = await getRealVirtualDevicesInfo();

    for (const data of examples){
        console.log(`Esempio n°${data.num_example} / ${data.type} / data.userMessage`);
        if(data.type === "TOP-DOWN"){
            const plan = await updatePlan(
                data.planFirstAutomation,
               // registered_automations_2,
                registered_automations_3,
                registered_expressions,
            );
            console.log(JSON.stringify(plan));
        }
    }
}

TestExtractApproachNoAutomations();
//TestExtractApproach_WithAutomations();
//TestUpdatePlanFirstRule();

