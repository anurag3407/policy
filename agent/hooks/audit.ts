import { defineHook } from "eve/hooks";

export default defineHook({
  events: {
    async "turn.settled"() {
      console.info(JSON.stringify({ event: "policy_router_turn_settled" }));
    },
    async "session.failed"() {
      console.info(JSON.stringify({ event: "policy_router_session_failed" }));
    },
  },
});
