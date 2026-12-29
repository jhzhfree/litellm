UPDATE "LiteLLM_UserTable"
SET teams = array_append(COALESCE(teams, '{}'), $2),
    updated_at = LOCALTIMESTAMP
WHERE user_id = $1
  AND NOT ($2 = ANY (COALESCE(teams, '{}')))
