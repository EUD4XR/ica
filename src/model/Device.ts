export interface Device {
    device_id: string;
    entity_id: string [];
    name: string;
    objectType: string;
    room?: string;
    device_class?: string;
}