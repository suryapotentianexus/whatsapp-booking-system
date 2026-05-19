import { ConversationState, ConversationStep, ServiceType, BookingStatus } from '../types';
import { StateMachine } from './stateMachine';
import { KeywordDetector } from './keywordDetector';
import { BusinessRules } from '../services/businessRules';
import { ConversationService } from '../services/conversationService';
import { BookingService } from '../services/bookingService';
import { getServiceListDisplay, getServiceDisplayName } from '../config/services';

export class MessageHandler {
    /**
     * Main entry point for incoming WhatsApp messages
     */
    static handleMessage(phoneNumber: string, text: string): string {
        let state = ConversationService.getState(phoneNumber);
        const input = text.trim();
        const lowerInput = input.toLowerCase();

        // 1. Check for Global/State-Reseeting Commands (Cancel, Restart, Hi)
        const globalResponse = this.handleGlobalCommands(state, input, lowerInput);
        if (globalResponse) return globalResponse;

        // 2. High-Priority State: ASK_SERVICE (Handles initial interaction and greetings)
        if (state.currentStep === ConversationStep.ASK_SERVICE) {
            const serviceResponse = this.handleAskServiceState(state, input, lowerInput);
            if (serviceResponse) return serviceResponse;
        }

        // 3. Middle-Layer: Shortcut Detection (Service + Date + Time intent extraction)
        const shortcutResponse = this.handleShortcuts(state, input, lowerInput);
        if (shortcutResponse) return shortcutResponse;

        // 4. Fallback: Standard State-Based Processing
        return this.handleNormalFlow(state, input, lowerInput);
    }

    /**
     * Phase 1: Global Commands (Cancel, Restart, Help, New Session)
     */
    private static handleGlobalCommands(state: ConversationState, input: string, lowerInput: string): string | null {
        // Restart/Start from finished or initial states
        if (state.currentStep === ConversationStep.START ||
            state.currentStep === ConversationStep.COMPLETED ||
            state.currentStep === ConversationStep.CANCELLED) {
            if (['hi', 'hello', 'book', 'appointment', 'start', 'restart'].some(k => lowerInput.includes(k))) {
                const next = StateMachine.getNextStep(state, 'restart');
                Object.assign(state, next);
                ConversationService.updateState(state);
                return this.getResponse(state);
            }
        }

        // Global Action Commands
        if (['cancel', 'restart', 'help'].includes(lowerInput)) {
            if (lowerInput === 'help') {
                return "I can help you book an appointment. You can say 'Restart' to start over or 'Cancel' to stop.";
            }

            if (lowerInput === 'cancel') {
                const cancelled = BookingService.cancelBooking(state.phoneNumber);
                const next = StateMachine.getNextStep(state, lowerInput);
                Object.assign(state, next);
                ConversationService.updateState(state);
                return cancelled ? "No problem 👍 Your booking has been cancelled." : "No problem 👍";
            }

            const next = StateMachine.getNextStep(state, lowerInput);
            Object.assign(state, next);
            ConversationService.updateState(state);
            return this.getResponse(state);
        }

        return null;
    }

    /**
     * Phase 2: ASK_SERVICE Specific Logic (Includes greeting normalization)
     */
    private static handleAskServiceState(state: ConversationState, input: string, lowerInput: string): string | null {
        // Handle greetings (Hiiiii -> Hi)
        if (this.isGreeting(input)) {
            return this.getResponse(state);
        }

        const service = KeywordDetector.detectService(input);
        if (!service) {
            const serviceList = getServiceListDisplay();
            return `Sorry, I didn't catch that 😊\nPlease reply with:\n${serviceList}`;
        }

        state.selectedService = service;

        // Detect additional info (shortcuts inside ASK_SERVICE)
        const date = KeywordDetector.detectDate(input);
        const time = KeywordDetector.detectTime(input);

        if (date) state.selectedDate = date;
        if (time) {
            const validationResult = this.validateAndApplyTime(state, time);
            if (typeof validationResult === 'string') return validationResult;
        }

        this.transitionState(state);
        ConversationService.updateState(state);
        return this.getResponse(state);
    }

    /**
     * Phase 3: Generic Shortcut Detection (Global intent extraction)
     */
    private static handleShortcuts(state: ConversationState, input: string, lowerInput: string): string | null {
        const shortcuts = KeywordDetector.detectShortcuts(input);
        if (!shortcuts.service && !shortcuts.date && !shortcuts.time) return null;

        // If in terminal state, start a fresh session
        if ([ConversationStep.COMPLETED, ConversationStep.CANCELLED, ConversationStep.START].includes(state.currentStep)) {
            state.currentStep = ConversationStep.ASK_SERVICE;
            state.selectedService = state.selectedDate = state.selectedTime = undefined;
        }

        if (shortcuts.service) state.selectedService = shortcuts.service;
        if (shortcuts.date) state.selectedDate = shortcuts.date;
        if (shortcuts.time) {
            const validationResult = this.validateAndApplyTime(state, shortcuts.time);
            if (typeof validationResult === 'string') return validationResult;
        }

        this.transitionState(state);
        ConversationService.updateState(state);
        return this.getResponse(state);
    }

    /**
     * Phase 4: Standard Sequential Flow
     */
    private static handleNormalFlow(state: ConversationState, input: string, lowerInput: string): string {
        switch (state.currentStep) {
            case ConversationStep.ASK_DATE:
                const date = KeywordDetector.detectDate(input);
                if (!date) return "Sorry, I didn't catch that date. You can say 'Today', 'Tomorrow', or 'In 3 days'.";
                state.selectedDate = date;
                state.currentStep = ConversationStep.ASK_TIME;
                break;

            case ConversationStep.ASK_TIME:
                const time = KeywordDetector.detectTime(input);
                if (!time) return "Please reply with a valid time (e.g., 10:00, 2pm).";
                const validationResult = this.validateAndApplyTime(state, time);
                if (typeof validationResult === 'string') return validationResult;
                state.currentStep = ConversationStep.CONFIRMATION;
                break;

            case ConversationStep.CONFIRMATION:
                if (lowerInput === 'yes' || lowerInput === 'y') {
                    BookingService.createBooking({
                        id: Date.now().toString(),
                        service: state.selectedService!,
                        date: state.selectedDate!,
                        time: state.selectedTime!,
                        customerPhone: state.phoneNumber,
                        status: BookingStatus.CONFIRMED,
                        createdAt: new Date()
                    });
                    state.currentStep = ConversationStep.COMPLETED;
                } else if (lowerInput === 'no' || lowerInput === 'n') {
                    state.currentStep = ConversationStep.ASK_TIME;
                    state.selectedTime = undefined;
                    ConversationService.updateState(state);
                    const serviceName = getServiceDisplayName(state.selectedService!);
                    const slots = BusinessRules.getAvailableSlots(state.selectedDate!);
                    const display = slots.slice(0, 3).map(s => `• ${s}`).join('\n');
                    return `No problem 👍 Please choose another time for ${serviceName} on ${state.selectedDate}.\n\nAvailable slots:\n${display}\n...\n\nReply with a time.`;
                } else {
                    return this.getResponse(state);
                }
                break;

            case ConversationStep.START:
            case ConversationStep.COMPLETED:
            case ConversationStep.CANCELLED:
                // Auto-reset state
                state.currentStep = ConversationStep.START;
                state.selectedService = state.selectedDate = state.selectedTime = undefined;
                ConversationService.updateState(state);
                return "No problem 👍\nLet me know if you’d like to book another time.";

            default:
                return "";
        }

        ConversationService.updateState(state);
        return this.getResponse(state);
    }

    /**
     * Consolidated time validation logic
     */
    private static validateAndApplyTime(state: ConversationState, time: string): string | boolean {
        if (!state.selectedDate) {
            state.selectedTime = time;
            return true;
        }

        const validation = BusinessRules.isValidSlot(state.selectedDate, time, BookingService.getBookings());
        if (!validation.valid) {
            const slots = BusinessRules.getAvailableSlots(state.selectedDate);
            const display = slots.slice(0, 3).map(s => `• ${s}`).join('\n');

            if (validation.reason === 'PAST_TIME') {
                return `Sorry, ${time} has already passed today.\n\nAvailable slots on ${state.selectedDate}:\n${display}\n...\nPlease choose a future time.`;
            } else if (validation.reason === 'ALREADY_BOOKED') {
                return `Sorry, that time slot is already booked. Please choose another time.`;
            } else {
                const hours = BusinessRules.getWorkingHours();
                return `Sorry, ${time} is outside our working hours (${hours}).\n\nAvailable slots on ${state.selectedDate}:\n${display}\n...\nPlease choose a time within working hours.`;
            }
        }

        state.selectedTime = time;
        return true;
    }

    /**
     * Logic for intelligent step transitions based on data completeness
     */
    private static transitionState(state: ConversationState): void {
        if (state.selectedService && state.selectedDate && state.selectedTime) {
            state.currentStep = ConversationStep.CONFIRMATION;
        } else if (state.selectedService && state.selectedDate) {
            state.currentStep = ConversationStep.ASK_TIME;
        } else if (state.selectedService) {
            state.currentStep = ConversationStep.ASK_DATE;
        } else {
            state.currentStep = ConversationStep.ASK_SERVICE;
        }
    }

    /**
     * Greeting normalization utilities
     */
    private static isGreeting(text: string): boolean {
        const normalized = text.toLowerCase().trim().replace(/(.)\1+/g, '$1');
        return ['hi', 'helo', 'hey', 'start'].includes(normalized);
    }

    /**
     * Message Factory: Assembles response strings based on state
     */
    private static getResponse(state: ConversationState): string {
        switch (state.currentStep) {
            case ConversationStep.ASK_SERVICE:
                return `Hi 👋\nI can help you book an appointment.\n\nWhat service do you need?\n${getServiceListDisplay()}\n\nReply with the number.`;

            case ConversationStep.ASK_DATE:
                return `Great 👍\nWhen would you like to book for ${getServiceDisplayName(state.selectedService!)}?\n\nYou can reply like:\n• Today\n• Tomorrow\n• In 2 days`;

            case ConversationStep.ASK_TIME:
                const slots = BusinessRules.getAvailableSlots(state.selectedDate!);
                const display = slots.slice(0, 3).map(s => `• ${s}`).join('\n');
                return `Perfect.\n\nAvailable time slots on ${state.selectedDate}:\n${display}\n...\n\nReply with a time.`;

            case ConversationStep.CONFIRMATION:
                return `Please confirm your booking 👇\n\nService: ${getServiceDisplayName(state.selectedService!)}\nDate: ${state.selectedDate}\nTime: ${state.selectedTime}\n\nReply YES to confirm or NO to cancel.`;

            case ConversationStep.COMPLETED:
                return `✅ Your appointment is confirmed!\n\nWe’ll see you on ${state.selectedDate} at ${state.selectedTime}.\nThank you 😊`;

            case ConversationStep.CANCELLED:
                return "No problem 👍\nLet me know if you’d like to book another time.";

            default:
                return "";
        }
    }
}
