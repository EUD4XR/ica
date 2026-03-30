export interface HAState {
    entity_id: string;
    state: string;
    attributes: {
        state_class: string;
        unit_of_measurement: string;
        id: string;
        device_class: string;
        friendly_name: string;
    };
}