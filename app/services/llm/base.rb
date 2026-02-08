module Llm
  class Base
    # Streams response tokens from LLM provider.
    # @param system_prompt [String, nil] system instructions
    # @param user_text [String] user message
    # @yield [String] each token/chunk as it arrives
    def chat_stream(system_prompt, user_text, &block)
      raise NotImplementedError, "#{self.class}#chat_stream must be implemented"
    end
  end
end
