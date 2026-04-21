import { ServiceType } from '../types';

/**
 * Garage Service Configuration
 * 
 * This configuration file defines the garage-specific services
 * without modifying the core ServiceType enum or business logic.
 * 
 * Integration Boundary:
 * - MessageHandler reads this config for display purposes only
 * - KeywordDetector remains unchanged
 * - ServiceType enum values remain for backward compatibility
 */

export interface GarageService {
    id: ServiceType;
    displayName: string;
    keywords: string[];
    emoji: string;
}

export const GARAGE_SERVICES: GarageService[] = [
    {
        id: ServiceType.OIL_CHANGE,
        displayName: 'Oil Change',
        keywords: ['oil', 'oil change', '1'],
        emoji: '🛢️'
    },
    {
        id: ServiceType.TYRE_REPLACEMENT,
        displayName: 'Tyre Replacement',
        keywords: ['tyre', 'tire', 'wheel', 'tyre replacement', '2'],
        emoji: '🚗'
    },
    {
        id: ServiceType.GENERAL_INSPECTION,
        displayName: 'General Inspection',
        keywords: ['inspection', 'check', 'general', 'general inspection', '3'],
        emoji: '🔧'
    },
    {
        id: ServiceType.BRAKE_CHECK,
        displayName: 'Brake Check',
        keywords: ['brake', 'brakes', 'brake check', '4'],
        emoji: '🛑'
    }
];

/**
 * Get formatted service list for display in WhatsApp messages
 */
export function getServiceListDisplay(): string {
    return GARAGE_SERVICES
        .slice(0, 3) // Display first 3 services (matching original flow)
        .map((service, index) => `${index + 1}️⃣ ${service.displayName}`)
        .join('\n');
}

/**
 * Get service display name by ServiceType
 */
export function getServiceDisplayName(serviceType: ServiceType): string {
    const normalizedService = normalizeServiceType(serviceType);
    const service = GARAGE_SERVICES.find(s => s.id === normalizedService);
    return service ? service.displayName : normalizedService;
}

/**
 * Backward compatibility helper:
 * maps legacy persisted values to canonical service enum values.
 */
export function normalizeServiceType(serviceType: string): ServiceType {
    const normalized = serviceType.trim();

    switch (normalized) {
        case 'Plumbing':
            return ServiceType.OIL_CHANGE;
        case 'Electrical':
            return ServiceType.TYRE_REPLACEMENT;
        case 'GeneralInspection':
        case 'General Inspection':
            return ServiceType.GENERAL_INSPECTION;
        default:
            return normalized as ServiceType;
    }
}
