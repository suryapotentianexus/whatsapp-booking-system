import test from 'node:test';
import assert from 'node:assert/strict';
import { StateMachine } from '../src/logic/stateMachine';
import { ConversationStep, type ConversationState } from '../src/types';

function makeState(step: ConversationStep): ConversationState {
  return {
    phoneNumber: '15550000031',
    currentStep: step,
    updatedAt: new Date()
  };
}

test('state machine valid transitions', () => {
  assert.equal(StateMachine.getNextStep(makeState(ConversationStep.START), 'hi').currentStep, ConversationStep.ASK_SERVICE);
  assert.equal(StateMachine.getNextStep(makeState(ConversationStep.ASK_SERVICE), '1').currentStep, ConversationStep.ASK_DATE);
  assert.equal(StateMachine.getNextStep(makeState(ConversationStep.ASK_DATE), 'tomorrow').currentStep, ConversationStep.ASK_TIME);
  assert.equal(StateMachine.getNextStep(makeState(ConversationStep.ASK_TIME), '10:00').currentStep, ConversationStep.CONFIRMATION);
  assert.equal(StateMachine.getNextStep(makeState(ConversationStep.CONFIRMATION), 'yes').currentStep, ConversationStep.COMPLETED);
});

test('state machine invalid/unsupported transition stays safe', () => {
  assert.equal(StateMachine.getNextStep(makeState(ConversationStep.CONFIRMATION), 'maybe').currentStep, ConversationStep.CONFIRMATION);
});

test('state machine global commands work from any state', () => {
  assert.equal(StateMachine.getNextStep(makeState(ConversationStep.ASK_TIME), 'cancel').currentStep, ConversationStep.CANCELLED);
  assert.equal(StateMachine.getNextStep(makeState(ConversationStep.CONFIRMATION), 'restart').currentStep, ConversationStep.ASK_SERVICE);
});

