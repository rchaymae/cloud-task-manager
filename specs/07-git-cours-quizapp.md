# Spec — git-cours (Quiz App)

**Repo:** rchaymae/git-cours (private) · **Local path:** /home/user/git-cours

## Purpose
Spring Boot REST "quiz app" (learning project): a bank of multiple-choice questions by category; create a quiz of N random questions from a category; fetch the quiz questions without the answers; submit answers and get a score.

## Stack
Java 21, Spring Boot 3.5.6 (web, data-jpa), PostgreSQL (`jdbc:postgresql://localhost:5432/quiz`, postgres/0000), Lombok. Package `com.microtesto.quizapp`.

## Endpoints
| Method | Path | Behaviour |
|---|---|---|
| GET | /questions/allQuestions | all questions |
| GET | /questions/category/{cat} | questions in a category |
| POST | /questions | add a question `{questionText, choiceA, choiceB, choiceC, correctChoice, category}` → "OK" |
| POST | /quiz | `{title, type(category), noOfQts}` → creates quiz with random questions of that category |
| GET | /quiz/{id} | quiz questions WITHOUT correctChoice/category (QuestionsWrapper) |
| POST | /quiz/answers | `[{id, userAnswer}]` → integer score |

## Known defects
- `GET /quiz/{id}` for unknown id → `quiz.get()` throws → 500; expected 404.
- `POST /quiz/answers` with an unknown question id → NPE → 500; expected: count as wrong (or 400).
- `POST /quiz` returns an empty 200 body; expected 201 with a message or the created quiz id.
- `QuestionsWrapper` and `Answer` are `@Entity` though they're DTOs → creates useless tables; make them plain DTOs.
- Field `NoOfQts` → JSON property naming is confusing; verify that `noOfQts` in JSON binds correctly (fix with `@JsonProperty` or rename if not).
- No sample data → provide a small seed (e.g. `data.sql` or CommandLineRunner only when table is empty) so the app is usable out of the box.

## How to run here
PostgreSQL on localhost:5432; database `quiz` exists; postgres/0000. Port `--server.port=8106`.

## Acceptance criteria
- Builds; `mvn test` passes; app starts.
- curl: list questions, add question, list by category, create quiz, get quiz (no answers leaked), submit answers → correct score; unknown quiz → 404.
