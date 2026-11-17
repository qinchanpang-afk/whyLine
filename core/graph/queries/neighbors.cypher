// One hop around any object, in any direction. The context chain walks hop by hop
// (issue -> incident -> page -> people), so one generic query covers every link and
// the app needs a read:graph:* scope for each object type it can reach.
// Validate in TWG Labs Query Builder before registering (spike S2).
MATCH (start {ari: $ari})-[r]-(neighbor)
RETURN neighbor
LIMIT 50
