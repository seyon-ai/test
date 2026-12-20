const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { initializeTestEnvironment, assertSucceeds, assertFails } = require("@firebase/rules-unit-testing");
const { ref, set, get, remove, query, orderByChild, limitToLast, serverTimestamp } = require("firebase/database");

const emulator = process.env.FIREBASE_DATABASE_EMULATOR_HOST ?? "127.0.0.1:9000";
const separator = emulator.lastIndexOf(":");
if (separator < 1) throw new Error("Set FIREBASE_DATABASE_EMULATOR_HOST to host:port.");
const databaseHost = emulator.slice(0, separator);
const databasePort = Number(emulator.slice(separator + 1));
const projectId = process.env.GCLOUD_PROJECT ?? "demo-sarenga";
const rules = fs.readFileSync(path.resolve(__dirname, "../../database.rules.json"), "utf8");

(async () => {
  const env = await initializeTestEnvironment({
    projectId,
    database: { host: databaseHost, port: databasePort, rules },
  });
  try {
    await env.clearDatabase();
    const admin = env.authenticatedContext("seed-admin", { admin: true }).database();
    const publicPolicy = (postingRule) => ({ visibility: "public", postingRule });
    await assertSucceeds(set(ref(admin, "communityPolicies/public-group"), publicPolicy("everyone")));
    await assertSucceeds(set(ref(admin, "communityPolicies/invite-group"), {
      visibility: "invitationOnly", postingRule: "everyone",
    }));
    await assertSucceeds(set(ref(admin, "communityPolicies/admin-post-group"), publicPolicy("adminOnly")));
    await assertSucceeds(set(ref(admin, "communityPolicies/selected-post-group"), publicPolicy("selectedMembers")));

    const member = env.authenticatedContext("member-1").database();
    const policy = await assertSucceeds(get(ref(member, "communityPolicies/public-group/visibility")));
    assert.equal(policy.val(), "public");
    await assertSucceeds(set(ref(member, "communities/public-group/members/member-1"), {
      uid: "member-1", displayName: "Tester", role: "member", joinedAt: serverTimestamp(),
      photoUrl: "https://example.com/tester.jpg",
    }));
    await assertSucceeds(get(ref(member, "communities/public-group/members")));
    const member4 = env.authenticatedContext("member-4").database();
    await assertFails(set(ref(member4, "communities/public-group/members/member-4"), {
      uid: "member-4", displayName: "Bad Photo", role: "member", joinedAt: serverTimestamp(), photoUrl: 123,
    }));
    await assertSucceeds(set(ref(member, "communities/public-group/messages/msg-1"), {
      authorId: "member-1", authorName: "Tester", text: "hello", sentAt: serverTimestamp(),
      authorPhotoUrl: "https://example.com/tester.jpg",
    }));
    const visibleMessages = await assertSucceeds(get(query(
      ref(member, "communities/public-group/messages"), orderByChild("sentAt"), limitToLast(100),
    )));
    assert.equal(visibleMessages.hasChild("msg-1"), true);
    assert.equal(visibleMessages.child("msg-1/text").val(), "hello");
    await assertFails(set(ref(member, "communities/public-group/messages/msg-invalid-photo"), {
      authorId: "member-1", authorName: "Tester", text: "bad photo type", sentAt: serverTimestamp(), authorPhotoUrl: 123,
    }));
    await assertFails(set(ref(member, "communities/public-group/typing/member-1"), {
      displayName: "Tester", typing: true, updatedAt: serverTimestamp(), unexpected: true,
    }));
    await assertSucceeds(set(ref(member, "communities/public-group/typing/member-1"), {
      displayName: "Tester", typing: true, updatedAt: serverTimestamp(),
    }));
    const activeTypers = await assertSucceeds(get(ref(member, "communities/public-group/typing")));
    assert.equal(activeTypers.hasChild("member-1"), true);
    await assertFails(get(ref(env.authenticatedContext("stranger").database(), "communities/public-group/typing")));
    await assertSucceeds(remove(ref(member, "communities/public-group/typing/member-1")));
    await assertFails(set(ref(member, "communities/public-group/messages/msg-extra-field"), {
      authorId: "member-1", authorName: "Tester", text: "reject unknown fields",
      sentAt: serverTimestamp(), unexpected: true,
    }));

    const member2 = env.authenticatedContext("member-2").database();
    await assertFails(get(ref(member2, "communities/public-group/messages")));
    await assertFails(set(ref(member2, "communities/public-group/members/member-2"), {
      uid: "member-2", displayName: "Member Two", role: "member", joinedAt: serverTimestamp(), unexpected: true,
    }));
    await assertFails(set(ref(member2, "communities/public-group/members/member-2"), {
      uid: "member-2", displayName: "Member Two", role: "contributor", joinedAt: serverTimestamp(),
    }));
    await assertSucceeds(set(ref(member2, "communities/public-group/members/member-2"), {
      uid: "member-2", displayName: "Member Two", role: "member", joinedAt: serverTimestamp(),
    }));
    await assertSucceeds(set(ref(member2, "communities/public-group/typing/member-2"), {
      displayName: "Member Two", typing: true, updatedAt: serverTimestamp(),
    }));
    await assertFails(set(ref(member2, "communities/public-group/typing/member-1"), {
      displayName: "Member Two", typing: true, updatedAt: serverTimestamp(),
    }));
    await assertSucceeds(remove(ref(member2, "communities/public-group/typing/member-2")));
    await assertFails(set(ref(member, "communities/invite-group/members/member-1"), {
      uid: "member-1", displayName: "Tester", role: "member", joinedAt: serverTimestamp(),
    }));
    await assertFails(set(ref(member, "communities/admin-post-group/messages/blocked-msg"), {
      authorId: "member-1", authorName: "Tester", text: "admin-only block", sentAt: serverTimestamp(),
    }));

    await assertSucceeds(set(ref(admin, "communities/admin-post-group/members/seed-admin"), {
      uid: "seed-admin", displayName: "Administrator", role: "admin", joinedAt: serverTimestamp(),
    }));
    await assertSucceeds(set(ref(admin, "communities/admin-post-group/messages/admin-msg"), {
      authorId: "seed-admin", authorName: "Administrator", text: "admin post", sentAt: serverTimestamp(),
    }));

    await assertSucceeds(set(ref(admin, "communities/selected-post-group/members/member-2"), {
      uid: "member-2", displayName: "Contributor", role: "contributor", joinedAt: serverTimestamp(),
    }));
    await assertSucceeds(set(ref(member2, "communities/selected-post-group/messages/contributor-msg"), {
      authorId: "member-2", authorName: "Contributor", text: "selected-member post", sentAt: serverTimestamp(),
    }));
    const member3 = env.authenticatedContext("member-3").database();
    await assertSucceeds(set(ref(member3, "communities/selected-post-group/members/member-3"), {
      uid: "member-3", displayName: "Regular Member", role: "member", joinedAt: serverTimestamp(),
    }));
    await assertFails(set(ref(member3, "communities/selected-post-group/messages/blocked-msg"), {
      authorId: "member-3", authorName: "Regular Member", text: "not selected", sentAt: serverTimestamp(),
    }));

    await assertFails(set(ref(admin, "communityPolicies/unknown-field-group"), {
      visibility: "public", postingRule: "everyone", unexpected: true,
    }));
    await assertFails(set(ref(member, "communityPolicies/public-group/visibility"), "invitationOnly"));
    await assertFails(set(ref(env.unauthenticatedContext().database(), "communityPolicies/public-group/visibility"), "public"));

    console.log("PASS: public join/chat with profile photos, typing presence, invitation-only denial, all posting modes, anti-self-promotion, and unknown-field protection.");
  } finally {
    await env.cleanup();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
