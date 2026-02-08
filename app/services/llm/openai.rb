module Llm
  class Openai < Base
    MODEL = "gpt-4o-mini".freeze

    def initialize
      @client = OpenAI::Client.new(access_token: ENV.fetch("OPENAI_API_KEY"))
    end

    def chat(system_prompt, user_text)
      messages = []
      messages << { role: "system", content: system_prompt } if system_prompt.present?
      messages << { role: "user", content: user_text }

      response = @client.chat(parameters: { model: MODEL, messages: messages })

      response.dig("choices", 0, "message", "content")
    end
  end
end
