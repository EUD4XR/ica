// Add interface for Home Assistant automation
export interface HAAutomation {
    id: string;
    alias: string;
    description: string;
    trigger: any[];
    action: any[];
}