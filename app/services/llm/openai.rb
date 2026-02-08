module Llm
  class Openai < Base
    MODEL = "gpt-4o-mini".freeze

    def initialize
      @client = OpenAI::Client.new(access_token: ENV.fetch("OPENAI_API_KEY"))
    end

    def chat_stream(system_prompt, user_text, &block)
      messages = []
      messages << { role: "system", content: system_prompt } if system_prompt.present?
      messages << { role: "user", content: user_text }

      @client.chat(parameters: {
        model: MODEL,
        messages: messages,
        stream: proc { |chunk|
          token = chunk.dig("choices", 0, "delta", "content")
          block.call(token) if token.present?
        }
      })
    end
  end
end
