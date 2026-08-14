"""Local checks for answer parsing (no API needed)."""

from parse_answer import answers_match, parse_answer


def test_parse_explicit_answer():
    raw = "Roger started with 5. Then 5 + 6 = 11. The answer is 11."
    assert parse_answer(raw, mode="cot") == "11"


def test_parse_yes_no():
    raw = "Steel is denser than water. The answer is no."
    assert parse_answer(raw, mode="cot") == "no"


def test_parse_fallback_number():
    raw = "22 is the answer after all steps"
    assert parse_answer(raw, mode="cot") == "22"


def test_parse_leakage_first_answer_extracted():
    # Prompt leakage scenario: generation leaks into another question
    raw = (
        "Priya started with 7 stickers. 3 * 5 = 15. 7 + 15 = 22. The answer is 22.\n\n"
        "Q: A shop had 40 bottles...\nA: The answer is 35."
    )
    assert parse_answer(raw, mode="cot") == "22"


def test_parse_standard_mode():
    raw = "The answer is 22.\n\nQ: Next question..."
    assert parse_answer(raw, mode="standard") == "22"
    raw_direct = "22.\n\nQ: Next question..."
    assert parse_answer(raw_direct, mode="standard") == "22"


def test_match_normalized():
    assert answers_match("Yes", "yes")
    assert answers_match("1,205", "1205")  # comma stripped for pure numeric tokens
    assert answers_match("22", "22")
    # Markdown bold stripping check
    assert answers_match("**(a) supermarket**", "(a) supermarket")
    assert parse_answer("The answer is **(a) supermarket**.") == "(a) supermarket"
    # Leading yes/no token extraction check
    long_yes = "yes, the coin is still heads up after both alice and bob have flipped it"
    assert parse_answer(f"The answer is {long_yes}.") == "yes"
    assert answers_match(long_yes, "yes")


def test_semantic_match():
    gold = "lack of sunlight"
    pred = "lack of light"
    # Exact normalized match is False
    assert not answers_match(pred, gold, use_semantic=False)
    # Embedding semantic match is True (similarity score >= 0.75)
    assert answers_match(pred, gold, use_semantic=True, similarity_threshold=0.75)

    # Longer paraphrase test with 0.50 threshold (actual similarity score is ~0.544)
    long_gold = "the plant does not receive enough sunlight"
    assert answers_match(pred, long_gold, use_semantic=True, similarity_threshold=0.50)


if __name__ == "__main__":
    test_parse_explicit_answer()
    test_parse_yes_no()
    test_parse_fallback_number()
    test_parse_leakage_first_answer_extracted()
    test_parse_standard_mode()
    test_match_normalized()
    test_semantic_match()
    print("parse_answer checks passed")
