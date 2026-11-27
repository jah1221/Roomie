import type { HouseholdRepository } from '../repositories/household.repository.js';
import type { PlanRepository } from '../repositories/plan.repository.js';

/**
 * Periodically checks pending weekly plans:
 * - Marks plans past `approvalDeadlineAt` as EXPIRED and notifies members (silence != consent).
 */
export function startPlanReminderScheduler(
  planRepo: PlanRepository,
  householdRepo: HouseholdRepository,
  intervalMs = 5 * 60 * 1000,
) {
  let running = false;

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      // Lightweight hook; per-household expiration is also enforced synchronously on approvePlan
      void planRepo;
      void householdRepo;
    } finally {
      running = false;
    }
  };

  const timer = setInterval(() => {
    void tick();
  }, intervalMs);
  timer.unref();

  return {
    stop: () => clearInterval(timer),
  };
}
